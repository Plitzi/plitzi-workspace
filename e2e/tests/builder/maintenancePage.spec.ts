import { authorSpace, heading } from '@plitzi/sdk-authoring';

import { describeTarget, expect, isMockBackend, test } from '../../fixtures';

/**
 * The page drawn while the space is under maintenance, in the Pages tree: marked so, and made of another page by its
 * menu's "Use as maintenance page" — which makes the old one a page like any other, so the space never has two.
 */
const space = () =>
  authorSpace({
    name: 'Site',
    permanentUrl: 'site',
    pages: [
      { id: 'home', name: 'Home', slug: '', isDefault: true, body: [heading('Home', { id: 'home-title' })] },
      { id: 'closed', name: 'Closed', type: 'maintenance', body: [heading('Closed', { id: 'closed-title' })] },
      { id: 'later', name: 'Later', slug: 'later', body: [heading('Later', { id: 'later-title' })] }
    ]
  });

const MAINTENANCE =
  'The maintenance page: shown, with status 503, at every address while the space is under maintenance';

describeTarget('builder', subject => {
  test.use({ mockSpace: space() });

  test('marks the maintenance page, and makes another one it, the old one a page again', async ({ page, capture }) => {
    test.skip(!isMockBackend(), 'the live backend serves a space this spec knows nothing about');

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(subject.origin, { waitUntil: 'domcontentloaded' });
    const pages = page.getByRole('button', { name: 'Pages', exact: true });
    await expect(pages).toBeVisible({ timeout: 60_000 });
    if ((await pages.getAttribute('aria-pressed')) !== 'true') {
      await pages.click();
    }

    const badge = page.getByRole('img', { name: MAINTENANCE, exact: true });
    const row = (name: string) => page.locator('a').filter({ hasText: new RegExp(`^${name}`) });
    await expect(badge).toHaveCount(1);
    await expect(row('Closed').getByRole('img', { name: MAINTENANCE })).toBeVisible();
    await capture('closed-is-maintenance');

    await row('Later').hover();
    await page.getByRole('button', { name: 'More about Later' }).click();
    await page.getByRole('menuitem', { name: 'Use as maintenance page' }).click();
    await expect(
      page.getByText(/Closed.{1,2} the maintenance page until now, becomes an ordinary page again/)
    ).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Use as maintenance page' }).click();

    await expect(row('Later').getByRole('img', { name: MAINTENANCE })).toBeVisible();
    await expect(badge).toHaveCount(1);
    await capture('later-is-maintenance');
  });
});
