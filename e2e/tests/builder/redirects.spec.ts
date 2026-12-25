import { authorSpace, heading } from '@plitzi/sdk-authoring';

import { describeTarget, expect, isMockBackend, test } from '../../fixtures';

/**
 * A page moved in the builder: its old address leads to it from then on, said as it happens, marked on its row of the
 * Pages panel and listed in Settings — where another is written, and one that does nothing is not taken.
 */
const space = () =>
  authorSpace({
    name: 'Site',
    permanentUrl: 'site',
    pages: [
      { id: 'home', name: 'Home', slug: '', isDefault: true, body: [heading('Home', { id: 'home-title' })] },
      { id: 'plans', name: 'Plans', slug: 'plans', body: [heading('Plans', { id: 'plans-title' })] },
      { id: 'lost', name: 'Lost', type: 'notFound', body: [heading('Lost', { id: 'lost-title' })] }
    ]
  });

describeTarget('builder', subject => {
  test.use({ mockSpace: space() });

  test('keeps the address a page leaves, marks the page and lists it', async ({ page, capture }) => {
    test.skip(!isMockBackend(), 'the live backend serves a space this spec knows nothing about');

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${subject.origin}/plans`, { waitUntil: 'domcontentloaded' });
    const pages = page.getByRole('button', { name: 'Pages', exact: true });
    await expect(pages).toBeVisible({ timeout: 60_000 });
    if ((await pages.getAttribute('aria-pressed')) !== 'true') {
      await pages.click();
    }

    const row = page.locator('a').filter({ hasText: /^Plans/ });
    await expect(row.getByRole('button', { name: /Receives redirects/ })).toHaveCount(0);
    await row.click();
    const layers = page.getByRole('button', { name: 'Layers', exact: true });
    if ((await layers.getAttribute('aria-pressed')) !== 'true') {
      await layers.click();
    }

    // The page's own layer, by its id: its settings are what it is selected for.
    await page.getByText('plans', { exact: true }).click();
    await page.getByRole('tab', { name: 'Settings', exact: true }).click();
    const address = page.getByLabel('Address', { exact: true });
    await expect(address).toHaveValue('plans');
    await address.fill('pricing');
    await expect(page.getByText('Press Enter to save the address')).toBeVisible();
    await address.press('Enter');

    await expect(page.getByText('/plans now redirects to /pricing, so links to it still work.')).toBeVisible();
    await pages.click();
    await expect(row.getByRole('button', { name: /^Receives redirects from \/plans/ })).toBeVisible();
    await capture('moved');

    await row.getByRole('button', { name: /Receives redirects/ }).click();
    await expect(page.getByRole('heading', { name: '1 redirect' })).toBeVisible();
    await expect(page.getByText('Plans · /pricing')).toBeVisible();

    await page.getByRole('button', { name: 'Add redirect' }).click();
    const form = page.locator('form').filter({ has: page.getByLabel('Old address') });
    await form.getByLabel('Old address').fill('/pricing');
    await form.getByLabel('Goes to', { exact: true }).selectOption('home');
    await form.getByRole('button', { name: 'Add redirect' }).click();
    await expect(form.getByRole('alert')).toContainText('is the address of the page "plans"');

    await form.getByLabel('Old address').fill('/old/*');
    await form.getByLabel('Type').selectOption('301');
    await form.getByRole('button', { name: 'Add redirect' }).click();
    await expect(page.getByRole('heading', { name: '2 redirects' })).toBeVisible();
    await expect(page.getByText('Permanent (301)')).toBeVisible();
    await capture('listed');
  });
});
