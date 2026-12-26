import { authorSpace, button, e2e, form, formControl, heading, onClick, setState, text } from '@plitzi/sdk-authoring';

import { describeTarget, expect, test } from '../../fixtures';
import { openPanel } from '../../helpers/panels';
import { mockBackend } from '../../mock';

import type { Page } from '@playwright/test';

/**
 * The space's own tests in the builder: the list and how each stands; one recorded by using the page, with the checks
 * proposed of what each step changed; one opened, played and held; and an element check written in its form. Against the mocked backend, which keeps what a save sends — the runner on the server is held by the server's suite.
 */

/** `name` apart where a test saves: the backend keeps one set of tests per space, and tests run at the same time. */
const greetingSpace = (name = 'greeting-flows', { greeting = 'Welcome back', about = 'About us' } = {}) =>
  authorSpace({
    name,
    permanentUrl: name,
    tests: {
      e2e: [
        e2e.test({
          id: 'says-thanks',
          title: 'A visitor says hello and is thanked',
          page: '/',
          steps: [
            e2e.expectHidden('thanks'),
            e2e.click('hello'),
            e2e.expectText('thanks', 'Thanks for saying hello'),
            // Read from the canvas' own window: the studio puts the page's state bridge there.
            e2e.expectState('greeted', true)
          ]
        }),
        e2e.test({
          id: 'types-a-name',
          title: 'A visitor types their name on a phone',
          page: '/',
          width: 390,
          steps: [e2e.type('name', 'Ana'), e2e.expectShown('hello')]
        }),
        e2e.test({
          id: 'wrong-words',
          title: 'Expects words the page never shows',
          page: '/',
          steps: [e2e.expectText('greeting', 'Goodbye')]
        })
      ]
    },
    pages: [
      {
        id: 'greeting-page',
        name: 'Home',
        slug: '',
        body: [
          text({ id: 'greeting', content: greeting }),
          button({
            id: 'hello',
            content: 'Say hello',
            flows: [[onClick(), setState({ key: 'greeted', type: 'boolean', value: true })]]
          }),
          text({ id: 'thanks', content: 'Thanks for saying hello', visible: 'state.greeted' }),
          form({ id: 'signup', children: [formControl({ id: 'name', name: 'name', label: 'Name' })] })
        ]
      },
      { id: 'about-page', name: 'About', slug: 'about', body: [heading(about, { id: 'about', subType: 'h1' })] }
    ]
  });

const listed = (page: Page) => page.getByRole('region', { name: 'Tests', exact: true });

const opened = (page: Page) => page.getByRole('region', { name: 'Test', exact: true });

/** What the builder keeps in the browser of the tests played. */
const keptTests = (page: Page): Promise<unknown[]> =>
  page.evaluate(
    () =>
      new Promise<unknown[]>((resolve, reject) => {
        const request = indexedDB.open('plitzi-tests');
        request.onerror = () => reject(new Error('the browser keeps none'));
        request.onsuccess = () => {
          const database = request.result;
          const all: IDBRequest<unknown[]> = database.transaction('tests').objectStore('tests').getAll();
          all.onerror = () => reject(new Error('the browser keeps none'));
          all.onsuccess = () => {
            database.close();
            resolve(all.result);
          };
        };
      })
  );

const canvas = (page: Page) => page.frameLocator('iframe').first();

const openTests = async (page: Page, origin: string): Promise<void> => {
  await page.goto(origin, { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Publish')).toBeVisible({ timeout: 60_000 });
  await openPanel(page, 'Tests');
};

describeTarget('builder', subject => {
  // The picture of a step is a frame where nothing runs: the guard's own two scripts, put in every frame, are refused there.
  test.use({ allowedConsoleErrors: [/^console\.error: Blocked script execution in 'about:srcdoc'/] });

  test('writes an element check and lists it with how it stands', async ({ page, capture }) => {
    await openTests(page, subject.origin);
    await expect(page.getByText('No tests yet')).toBeVisible();
    await page.getByRole('tab', { name: 'Element checks' }).click();
    await expect(page.getByText('No element checks yet')).toBeVisible();
    await capture('tests-empty');

    await page.getByRole('button', { name: 'Add an element check' }).click();
    await page.getByLabel('Title').fill('The page shows');
    await capture('unit-test-form');
    await page.getByRole('button', { name: 'Save', exact: true }).click();

    await expect(page.getByText('The page shows')).toBeVisible();
    await expect(page.getByText('Passes')).toBeVisible();
    await capture('unit-test-listed');
  });

  test.describe('a test recorded', () => {
    test.use({ mockSpace: greetingSpace('greeting-flows-saved') });

    test('writes what is done on the page, proposes what changed, plays it and keeps it', async ({ page, capture }) => {
      await openTests(page, subject.origin);
      await page.getByRole('button', { name: 'Record a test' }).click();

      const panel = opened(page);
      await expect(panel.getByText('Recording. Use the page as a visitor would.')).toBeVisible();
      await expect(canvas(page).locator('[data-plitzi-el="hello"]')).toBeVisible({ timeout: 30_000 });
      await canvas(page).locator('[data-plitzi-el="hello"]').click();

      // The step by the name on the button; and what it changed, a press away from being checked.
      const steps = panel.getByRole('list', { name: 'Steps' });
      await expect(steps.getByText('Say hello')).toBeVisible();
      const offered = panel.getByRole('group', { name: 'Suggested checks' });
      await expect(offered.getByText('Check the page shows “Thanks for saying hello”')).toBeVisible();
      await capture('test-recording');
      await offered.getByRole('button').first().click();
      await expect(steps.getByText('“Thanks for saying hello”')).toBeVisible();

      // Something else, chosen on the page: read, never pressed.
      await panel.getByRole('button', { name: 'Check', exact: true }).click();
      await canvas(page).locator('[data-plitzi-el="greeting"]').click();
      await expect(offered.getByText('What must be true of it?')).toBeVisible();
      await capture('test-picked');
      await offered.getByRole('button', { name: /is shown/ }).click();
      await panel.getByRole('button', { name: 'Stop recording' }).click();

      await panel.getByRole('button', { name: 'Play', exact: true }).click();
      await expect(panel.getByText(/^Passed 3 steps/)).toBeVisible({ timeout: 30_000 });
      await capture('test-passed');

      // Each step with the page as it was: pressed, that page stands in the canvas' place, before the press it is of.
      await panel.getByRole('button', { name: 'See the page at step 1' }).click();
      const then = page.getByRole('region', { name: 'The page at a step' });
      await expect(then.getByText('Click Say hello')).toBeVisible();
      const was = then.frameLocator('iframe');
      await expect(was.locator('[data-plitzi-el="hello"]')).toBeVisible();
      await expect(was.locator('[data-plitzi-el="thanks"]')).toBeHidden();
      await capture('test-page-at-step');
      await then.getByRole('button', { name: 'The step after' }).click();
      await expect(was.locator('[data-plitzi-el="thanks"]')).toBeVisible();
      await then.getByRole('button', { name: 'Close' }).click();
      await expect(then).toBeHidden();

      // Titled by what it does when nobody titled it.
      await panel.getByRole('button', { name: 'Save', exact: true }).click();
      await expect(panel.getByRole('button', { name: 'Save', exact: true })).toBeHidden();
      await panel.getByRole('button', { name: 'All tests' }).click();
      await expect(listed(page).getByRole('button', { name: /^Click Say hello, then check/ })).toBeVisible();
      await expect(listed(page).getByText('1 passes · 3 not run')).toBeVisible();
    });
  });

  test.describe('the tests of a space', () => {
    test.use({ mockSpace: greetingSpace() });

    test('plays a test up to the step pressed, and holds the page there', async ({ page, capture }) => {
      await openTests(page, subject.origin);
      await capture('tests-listed');
      await listed(page).getByRole('button', { name: 'A visitor says hello and is thanked', exact: true }).click();
      const panel = opened(page);
      await expect(panel.getByLabel('What it checks')).toHaveValue('A visitor says hello and is thanked');

      // The second step — the click — pressed: the test plays to it, and the page holds as it leaves it.
      const step = panel.getByRole('listitem').filter({ hasText: 'Say hello' }).first();
      await step.hover();
      await step.getByTitle('Play up to this step and pause').click();
      await expect(panel.getByText(/^Paused/)).toBeVisible({ timeout: 30_000 });
      await expect(canvas(page).locator('[data-plitzi-el="thanks"]')).toBeVisible();
      await capture('test-held');

      await panel.getByRole('button', { name: 'Continue' }).click();
      await expect(panel.getByText(/^Passed 4 steps/)).toBeVisible({ timeout: 30_000 });
    });

    test('opens the test open before a reload, and the list once it was left', async ({ page }) => {
      // The builder is loaded three times, and the dev server serves it unbundled: alongside the other worker, that did
      // not fit in the default 30 s, and the page was blank when the time ran out.
      test.slow();
      await openTests(page, subject.origin);
      await listed(page).getByRole('button', { name: 'A visitor types their name on a phone', exact: true }).click();
      const panel = opened(page);

      // 0 is the least: each step played at once — and kept, as the test open is, through a reload.
      await panel.getByLabel('Pause between steps, in milliseconds').fill('0');
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(panel.getByLabel('What it checks')).toHaveValue('A visitor types their name on a phone', {
        timeout: 60_000
      });
      await expect(panel.getByLabel('Pause between steps, in milliseconds')).toHaveValue('0');
      await panel.getByLabel('Pause between steps, in milliseconds').fill('-2');
      await expect(panel.getByLabel('Pause between steps, in milliseconds')).toHaveValue('0');

      await panel.getByRole('button', { name: 'All tests' }).click();
      await expect(listed(page)).toBeVisible();
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(listed(page)).toBeVisible({ timeout: 60_000 });
    });

    test('plays a test from its row, the list still shown, and another after it', async ({ page, capture }) => {
      await openTests(page, subject.origin);
      const row = (name: string) => listed(page).getByRole('listitem').filter({ hasText: name });
      const [phone, fails] = ['A visitor types their name on a phone', 'Expects words the page never shows'];
      await row(phone)
        .getByRole('button', { name: `Play “${phone}”` })
        .click();
      await row(fails)
        .getByRole('button', { name: `Play “${fails}”` })
        .click();
      await expect(row(phone).getByText(/^Playing \d/)).toBeVisible();
      await expect(row(fails).getByText('Waiting', { exact: true })).toBeVisible();
      await capture('play-in-list');

      await expect(row(phone).getByText('Passes', { exact: true })).toBeVisible({ timeout: 30_000 });
      // Drawn once by a frame, its picture is a small image from then on: there at once each time the list is.
      await expect(row(phone).locator('[data-test-thumbnail]')).toBeVisible();
      await expect(row(phone).locator('[data-test-picture]')).toHaveCount(0);
      await expect(row(fails).getByText('Fails', { exact: true })).toBeVisible({ timeout: 30_000 });
      await expect(page.locator('[data-offstage-canvas]')).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Play all' })).toBeVisible();

      // One waiting is taken out, one playing is stopped: the one still looking for its words, which cannot end first.
      await row(fails)
        .getByRole('button', { name: `Play “${fails}”` })
        .click();
      await row(phone)
        .getByRole('button', { name: `Play “${phone}”` })
        .click();
      await row(phone)
        .getByRole('button', { name: `Stop “${phone}”` })
        .click();
      await row(fails)
        .getByRole('button', { name: `Stop “${fails}”` })
        .click();
      await expect(listed(page).getByText('Stopped', { exact: true })).toHaveCount(2);
    });

    test('keeps how a test went, and its pictures, through a reload — until a page it goes through changes', async ({
      page
    }) => {
      test.slow();
      await openTests(page, subject.origin);
      const phone = 'A visitor types their name on a phone';
      const row = listed(page).getByRole('listitem').filter({ hasText: phone });
      await row.getByRole('button', { name: `Play “${phone}”` }).click();
      await expect(row.getByText('Passes', { exact: true })).toBeVisible({ timeout: 30_000 });
      await expect(row.locator('[data-test-thumbnail]')).toBeVisible();
      // Kept a moment after it is made, by the browser and out of the page's sight.
      await expect.poll(async () => JSON.stringify(await keptTests(page))).toContain('data:image/webp');

      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(row.getByText('Passes', { exact: true })).toBeVisible({ timeout: 60_000 });
      await expect(row.locator('[data-test-thumbnail]')).toBeVisible();
      await expect(row.locator('[data-test-picture]')).toHaveCount(0);
      await listed(page).getByRole('button', { name: phone, exact: true }).click();
      await expect(opened(page).getByText(/^Passed 2 steps/)).toBeVisible();
      await opened(page)
        .getByRole('button', { name: /^See the page at step/ })
        .first()
        .click();
      const whole = page.getByRole('region', { name: 'The page at a step' });
      await expect(whole.frameLocator('[data-test-picture]').locator('body')).not.toBeEmpty();
      await whole.getByRole('button', { name: 'Close' }).click();
      await opened(page).getByRole('button', { name: 'All tests' }).click();

      // A page the test never went to is changed: how it went still holds.
      await mockBackend(page, greetingSpace(undefined, { about: 'Who we are' }));
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(row.getByText('Passes', { exact: true })).toBeVisible({ timeout: 60_000 });

      // The page it goes through is: it is not known to pass any more.
      await mockBackend(page, greetingSpace(undefined, { greeting: 'Welcome' }));
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(row.getByText('Changed since', { exact: true })).toBeVisible({ timeout: 60_000 });
      await expect(row.getByText(/^It passed before the space changed/)).toBeVisible();
      await expect(row.getByText('Passes', { exact: true })).toHaveCount(0);
    });

    test('plays every test on the page in turn, and says of the one that fails what it found', async ({
      page,
      capture
    }) => {
      await openTests(page, subject.origin);
      await page.getByRole('button', { name: 'Play all' }).click();
      const playing = page.getByRole('region', { name: 'Playing all tests' });
      await expect(playing).toBeVisible();
      // The one being played is open on its steps by itself.
      await expect(playing.getByRole('button', { expanded: true })).toHaveCount(1);
      await expect(playing.getByRole('list', { name: /^Steps of/ })).toBeVisible();
      // The pause between steps is changed as they play.
      const pause = playing.getByLabel('Pause between steps, in milliseconds');
      await expect(pause).toHaveValue('250');
      await pause.fill('100');
      await expect(pause).toHaveValue('100');
      // Pressed while they play, a test shows its steps under it.
      await playing.getByRole('button', { name: /^Expects words the page never shows/ }).click();
      const steps = page.getByRole('list', { name: 'Steps of Expects words the page never shows' });
      await expect(steps.getByRole('listitem').first()).toBeVisible();
      await capture('play-all-live');

      await expect(listed(page).getByText('2 pass · 1 fails')).toBeVisible({ timeout: 60_000 });
      // Still read in the list once they have played, with what the one that fails found.
      await expect(steps.getByText('Expected', { exact: true })).toBeVisible();
      await listed(page).getByRole('button', { name: 'Hide its steps' }).click();
      await expect(steps).toHaveCount(0);
      await expect(listed(page).getByText('Passes', { exact: true })).toHaveCount(2);
      await expect(listed(page).getByText(/It reads "Welcome back/)).toBeVisible();
      await capture('play-all');

      // Opened, it says where it failed: what was expected, and what was found.
      await listed(page).getByRole('button', { name: 'Expects words the page never shows', exact: true }).click();
      const panel = opened(page);
      await expect(panel.getByText('Failed at step 1.')).toBeVisible();
      await expect(panel.getByText('Expected', { exact: true })).toBeVisible();
      await expect(panel.getByText('Welcome back shows “Goodbye”')).toBeVisible();
      await capture('test-failed');
    });

    test('says what is wrong with a step on the step itself, as it is written', async ({ page }) => {
      await openTests(page, subject.origin);
      await listed(page).getByRole('button', { name: 'A visitor says hello and is thanked', exact: true }).click();
      const panel = opened(page);
      await panel.getByRole('combobox', { name: 'Add a step by hand' }).selectOption('expectPosition');
      await panel.getByRole('button', { name: 'Done' }).click();

      // Read as it is written, before it is saved: the step says it is no relation, on itself.
      await expect(panel.getByText(/is no relation/)).toBeVisible();
    });

    test('stops the tests played in turn when asked, and says where they stand', async ({ page }) => {
      await openTests(page, subject.origin);
      await page.getByRole('button', { name: 'Play all' }).click();
      await page.getByRole('region', { name: 'Playing all tests' }).getByRole('button', { name: 'Stop' }).click();

      await expect(listed(page).getByText('Stopped', { exact: true }).first()).toBeVisible({ timeout: 30_000 });
      await expect(page.getByRole('button', { name: 'Play all' })).toBeEnabled();
    });

    test('suggests a test the space has not, written already', async ({ page, capture }) => {
      await openTests(page, subject.origin);
      const suggested = page.getByRole('region', { name: 'Suggested' });
      await expect(suggested).toBeVisible();
      await suggested
        .getByRole('button', { name: /^Open the suggested test/ })
        .first()
        .click();

      const panel = opened(page);
      await panel.getByRole('button', { name: 'Play', exact: true }).click();
      await expect(panel.getByText(/^Passed \d+ steps?/)).toBeVisible({ timeout: 30_000 });
      await expect(panel.getByRole('button', { name: 'Save', exact: true })).toBeEnabled();
      await capture('test-suggested');
    });

    test('offers no new test once the plan keeps no more, and names the plan that keeps more', async ({ page }) => {
      // A plan that keeps the three tests the space has: answered for this page, before the builder asks.
      await page.route(
        url => /^api\./.test(url.host) && /^\/spaces\/[^/]+\/entitlements$/.test(url.pathname),
        async route => {
          const headers = {
            'access-control-allow-origin': (await route.request().headerValue('origin')) ?? '*',
            'access-control-allow-credentials': 'true',
            'access-control-allow-headers': 'plitzi-access-token, content-type'
          };
          const entitlements = {
            tierLabel: 'Free',
            snapshotsKept: 0,
            analyticsDays: 7,
            journeysPerSpace: 3,
            serverRunsPerMonth: 10,
            moreJourneys: { requires: 'Site', allows: 10, upgradeUrl: 'https://plitzi.test/pricing?plan=site' },
            capabilities: {}
          };
          await route.fulfill(
            route.request().method() === 'OPTIONS'
              ? { status: 204, headers }
              : { status: 200, contentType: 'application/json', headers, body: JSON.stringify({ entitlements }) }
          );
        }
      );
      await openTests(page, subject.origin);

      await expect(page.getByRole('button', { name: 'Record a test' })).toBeDisabled();
      const notice = page.getByRole('status').filter({ hasText: 'The Free plan includes 3 tests per space' });
      await expect(notice).toBeVisible();
      await expect(notice.getByRole('link', { name: 'See the plans' })).toHaveAttribute(
        'href',
        'https://plitzi.test/pricing?plan=site'
      );

      // What the plan allows, and what is used of it: the tests kept, the month's plays and when they come back.
      const plan = page.getByRole('note', { name: 'Plan limits' });
      await expect(plan).toContainText(/Free plan · \d+ of 3 tests/);
      await expect(plan).toContainText('2 of 10 played on the server this month, back on 1 Nov');
    });

    test('plays the tests on the server, says how each went in the list, and shows the page at each step', async ({
      page,
      capture
    }) => {
      await openTests(page, subject.origin);
      await page.getByRole('button', { name: 'Run on the server' }).click();
      await expect(listed(page).getByText('Passes', { exact: true }).first()).toBeVisible();
      await listed(page).getByRole('button', { name: 'A visitor says hello and is thanked', exact: true }).click();

      await opened(page).getByRole('button', { name: 'See the page at step 1' }).click();
      await expect(page.getByRole('region', { name: 'The page at a step' })).toBeVisible();
      await capture('e2e-run-replayed');
    });
  });
});
