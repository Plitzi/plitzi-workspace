import { describeTarget, expect, test } from '../../../fixtures';
import { UNAVAILABLE_IDS, UNAVAILABLE_TEXT } from '../../../spaces';

/**
 * The space's unavailable page, drawn in a page's place when the space cannot be served: a provider the page cannot
 * go without failing — whether the page is opened or navigated to — and the server gone, for a visitor whose browser
 * kept its copy. Its words say why (`unavailable.reason`).
 */

// A document answered 503 is said in the console by the browser itself; it is the point of these pages.
test.use({ allowedConsoleErrors: [/status of 503/] });

describeTarget('unavailable-server', subject => {
  test('is drawn in the place of a page whose essential provider failed, at its address, with a 503', async ({
    page
  }) => {
    const response = await page.goto(`${subject.origin}/checkout`);

    expect(response?.status()).toBe(503);
    expect(response?.headers()['x-plitzi-unavailable']).toBe('providerFailed');
    await expect(page.getByRole('heading', { name: UNAVAILABLE_TEXT.down })).toBeVisible();
    await expect(page.locator(`[data-plitzi-el="${UNAVAILABLE_IDS.reason}"]`)).toHaveText('providerFailed');
    await expect(page.getByText(UNAVAILABLE_TEXT.prices)).toHaveCount(0);
    expect(new URL(page.url()).pathname).toBe('/checkout');
  });

  test('is drawn when the visitor navigates to that page, and leaves with them', async ({ page }) => {
    await page.goto(subject.origin);
    await expect(page.getByRole('heading', { name: UNAVAILABLE_TEXT.home })).toBeVisible();

    await page.locator(`[data-plitzi-el="${UNAVAILABLE_IDS.toCheckout}"]`).click();
    await expect(page).toHaveURL(`${subject.origin}/checkout`);
    await expect(page.getByRole('heading', { name: UNAVAILABLE_TEXT.down })).toBeVisible();
    await expect(page.locator(`[data-plitzi-el="${UNAVAILABLE_IDS.reason}"]`)).toHaveText('providerFailed');

    await page.goBack();
    await expect(page.getByRole('heading', { name: UNAVAILABLE_TEXT.home })).toBeVisible();
    await expect(page.getByRole('heading', { name: UNAVAILABLE_TEXT.down })).toHaveCount(0);
  });

  test('is not drawn for a provider the page can go without', async ({ page }) => {
    const response = await page.goto(`${subject.origin}/blog`);

    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { name: UNAVAILABLE_TEXT.blog })).toBeVisible();
    await expect(page.getByRole('heading', { name: UNAVAILABLE_TEXT.down })).toHaveCount(0);
  });

  // The browser's offline worker keeps the copy as the visitor passes; with the server gone, it stands in.
  test('stands in for a page when the server cannot be reached, for a visitor who came before', async ({
    page,
    context
  }) => {
    await page.goto(subject.origin);
    await expect(page.getByRole('heading', { name: UNAVAILABLE_TEXT.home })).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const names = await caches.keys();
          for (const name of names) {
            const kept = await (await caches.open(name)).match('/_plitzi/unavailable');
            if (kept) {
              return true;
            }
          }

          return false;
        })
      )
      .toBe(true);
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);

    // The server gone: nothing answers the page.
    await context.route(`${subject.origin}/blog`, route => route.abort('connectionrefused'));
    const response = await page.goto(`${subject.origin}/blog`);

    expect(response?.status()).toBe(503);
    await expect(page.getByRole('heading', { name: UNAVAILABLE_TEXT.down })).toBeVisible();
    await expect(page.locator(`[data-plitzi-el="${UNAVAILABLE_IDS.reason}"]`)).toHaveText('down');
  });
});
