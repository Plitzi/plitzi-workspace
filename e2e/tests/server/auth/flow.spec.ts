import { describeTarget, expect, test } from '../../../fixtures';
import { CREDENTIALS } from '../../../server/accounts';

/** A visitor becoming a member and back again, walked the way a person walks it.
 *
 *  Every step here is one that only holds end to end. Whether a guest may see a page is decided by the router
 *  from the session; whether the right name is on screen is decided by a binding resolving against the identity
 *  the server attached to the render; whether signing out actually signs you out is decided by a row in the
 *  account store no longer matching a token. None of those can be answered without a browser, a server, and a
 *  cookie travelling between them.
 *
 *  Run serially: the account store keeps ONE session per account, exactly as a real one does, so two tests signing
 *  in as the same person in parallel would each quietly retire the other's session. */
test.describe.configure({ mode: 'serial' });

const { editor, viewer } = CREDENTIALS;

describeTarget('auth-server', subject => {
  const signIn = async (page: import('@playwright/test').Page, who: { username: string; password: string }) => {
    await page.getByLabel('Username').fill(who.username);
    await page.getByLabel('Password').fill(who.password);
    await page.getByRole('button', { name: 'Sign in' }).click();
  };

  /** Written as named steps, so the journey can be WATCHED rather than only asserted: each one is its own entry in
   *  Playwright's UI timeline and its own numbered PNG under `.artifacts/screenshots/`. A page that passes every
   *  assertion and still looks wrong is caught by looking, and nowhere else. */
  test('the whole journey: guest, sign in, member pages, bindings, sign out', async ({ page, step }) => {
    // Turned away from the account page, where they were going goes with them, for the sign-in to send them back.
    const turnedAway = `${subject.origin}/login?redirect=${encodeURIComponent(`${subject.origin}/account`)}`;

    await step('guest home', async () => {
      // Both pages live at `/` and the router picks by session — nothing conditional is written into either one.
      await page.goto(subject.origin);

      await expect(page.getByRole('heading', { name: 'Welcome, guest' })).toBeVisible();
      await expect(page.getByText('You are not signed in.')).toBeVisible();
    });

    await step('member page turns a guest away', async () => {
      await page.goto(`${subject.origin}/account`);

      await expect(page).toHaveURL(turnedAway);
      await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    });

    await step('sign in, back where they were going', async () => {
      // The page they are standing on is guests-only, so the session itself is what moves them off it — to the
      // `redirect` its address carries, not the page's own target: a run's sign-in sent everybody home.
      await signIn(page, editor);

      await expect(page).toHaveURL(`${subject.origin}/account`);
      await expect(page.getByText(editor.email)).toBeVisible();
    });

    await step('member home, heading bound to the session', async () => {
      await page.goto(subject.origin);

      await expect(page.getByRole('heading', { name: editor.username })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Welcome, guest' })).toBeHidden();
    });

    await step('account page, reached by a link', async () => {
      await page.getByText('Your account').click();

      await expect(page).toHaveURL(/\/account$/);
      await expect(page.getByRole('heading', { name: 'Your account' })).toBeVisible();
      // Two more bindings, onto two different fields of the same identity.
      await expect(page.getByText(editor.username, { exact: true })).toBeVisible();
      await expect(page.getByText(editor.email)).toBeVisible();
    });

    await step('sign out', async () => {
      // Members-only page: losing the session moves them off it — home, a guest, since this home is a guest's too.
      // The page's own redirect (its sign-in) is for a guest who asked for it, and would send the visitor who just
      // signed out to sign in again (`signedOutHere`, NavigationProvider).
      await page.getByRole('button', { name: 'Sign out' }).click();

      await expect(page).toHaveURL(`${subject.origin}/`);
      await expect(page.getByRole('heading', { name: 'Welcome, guest' })).toBeVisible();
      await expect(page.getByText(editor.email)).toBeHidden();
    });

    await step('everything is somebody else’s again', async () => {
      await page.goto(subject.origin);
      await expect(page.getByRole('heading', { name: 'Welcome, guest' })).toBeVisible();

      await page.goto(`${subject.origin}/account`);
      await expect(page, 'the protected page was still reachable after signing out').toHaveURL(turnedAway);
    });
  });

  /** The bindings have to be resolved by the time the HTML leaves the server. Painted in afterwards they would
   *  still look right in a screenshot, and the page would ship a blank name to anything that does not run
   *  JavaScript — a crawler, a preview card, a reader on a slow connection. */
  test('the account page arrives with the identity already in it', async ({ page }) => {
    await page.goto(`${subject.origin}/login`);
    await signIn(page, editor);
    await expect(page.getByRole('heading', { name: editor.username })).toBeVisible();

    // Same context, so this request carries the session cookie the browser just received.
    const html = await (await page.request.get(`${subject.origin}/account`)).text();
    const body = html.slice(html.indexOf('<body'));

    expect(body, 'the email was not in the server-rendered markup').toContain(editor.email);
  });

  // Home's address has a page for members too, which the page signed out of still named: asked for by a guest, it was
  // refused, and home was loaded whole from the server.
  test('signing out on a page opened by its address goes home, asking for nothing that is refused', async ({
    page
  }) => {
    await page.goto(`${subject.origin}/login`);
    await signIn(page, editor);
    await expect(page.getByRole('heading', { name: editor.username })).toBeVisible();
    await page.goto(`${subject.origin}/account`);

    const documents: string[] = [];
    page.on('request', request => {
      if (request.isNavigationRequest()) {
        documents.push(request.url());
      }
    });
    await page.getByRole('button', { name: 'Sign out' }).click();

    await expect(page.getByRole('heading', { name: 'Welcome, guest' })).toBeVisible();
    expect(documents, 'home was loaded from the server').toEqual([]);
  });

  test('a second account sees its own identity, not the first one cached', async ({ page }) => {
    await page.goto(`${subject.origin}/login`);
    await signIn(page, viewer);

    await expect(page.getByRole('heading', { name: viewer.username })).toBeVisible();

    await page.goto(`${subject.origin}/account`);

    await expect(page.getByText(viewer.email)).toBeVisible();
    await expect(page.getByText(editor.email)).toBeHidden();
  });

  test.describe('a refused sign-in', () => {
    // The browser logs every failed request, and this test's whole point is to cause one. Allowed by pattern
    // rather than by switching the guard off, so anything else the page reports still fails the test.
    test.use({ allowedConsoleErrors: [/401 \(Unauthorized\)/] });

    test('leaves you a guest', async ({ page }) => {
      await page.goto(`${subject.origin}/login`);
      await signIn(page, { username: editor.username, password: 'not-the-password' });

      await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();

      await page.goto(subject.origin);

      await expect(page.getByRole('heading', { name: 'Welcome, guest' })).toBeVisible();
    });
  });

  // Back where the address says only on this site: anything else is the page's own target.
  test('a sign-in sent elsewhere by its address stays on this site', async ({ page }) => {
    await page.goto(`${subject.origin}/login?redirect=${encodeURIComponent('https://example.com/steal')}`);
    await signIn(page, viewer);

    await expect(page).toHaveURL(new RegExp(`^${subject.origin}/?$`));
    await expect(page.getByRole('heading', { name: viewer.username })).toBeVisible();
  });

  /** The redirect has to happen on the SERVER too. A guard that only runs in the browser is a guard that ships the
   *  protected page to anything that reads the response before running scripts. */
  test('the server itself turns a guest away from the member page', async ({ request }) => {
    const response = await request.get(`${subject.origin}/account`, { maxRedirects: 0 });

    expect(response.status()).toBe(302);
    // Where the guest was going goes with them, as in the browser.
    expect(response.headers().location).toBe(`/login?redirect=${encodeURIComponent(`${subject.origin}/account`)}`);
  });

  test.describe('a page kept from guests as if it did not exist', () => {
    // The document itself is the 404 these are about, and the 401 is what the page renews at: the browser logs both.
    test.use({ allowedConsoleErrors: [/404 \(Not Found\)|401 \(Unauthorized\)/] });

    const documentsOf = (page: import('@playwright/test').Page): number[] => {
      const statuses: number[] = [];
      page.on('response', response => {
        if (response.request().isNavigationRequest() && new URL(response.url()).pathname === '/staff') {
          statuses.push(response.status());
        }
      });

      return statuses;
    };

    // The server found nobody, whose session the page renewed as it started: "not found" stayed until a reload.
    test('opens for a visitor whose session was past its time, once renewed', async ({ page, context }) => {
      await page.goto(`${subject.origin}/login`);
      await signIn(page, viewer);
      await expect(page.getByRole('heading', { name: viewer.username })).toBeVisible();

      const documents = documentsOf(page);
      for (const statuses of [
        [404, 200],
        [404, 200, 404, 200]
      ]) {
        // What the browser does with the cookie as its token dies; the credential that renews it stays.
        await context.clearCookies({ name: 'e2e_session' });
        await page.goto(`${subject.origin}/staff`);

        await expect(page.getByRole('heading', { name: 'Staff only' })).toBeVisible();
        expect(documents).toEqual(statuses);
        // The page the server answered with has started, and forgotten that it was asked for.
        await expect
          .poll(() => page.evaluate(() => Object.keys(sessionStorage).filter(key => key.endsWith(':/staff'))))
          .toEqual([]);
      }
    });

    test('is asked once by a guest', async ({ page }) => {
      const documents = documentsOf(page);
      await page.goto(`${subject.origin}/staff`);
      await page.waitForLoadState('networkidle');

      await expect(page.getByRole('heading', { name: 'Staff only' })).toBeHidden();
      expect(documents).toEqual([404]);
    });
  });
});
