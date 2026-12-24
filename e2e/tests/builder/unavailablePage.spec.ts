import { apiContainer, authorSpace, heading, paragraph } from '@plitzi/sdk-authoring';

import { describeTarget, expect, isMockBackend, test } from '../../fixtures';

import type { Page } from '@playwright/test';

/**
 * The page drawn when the space cannot be served, in the Pages tree and its settings: marked so, made of another page by
 * its menu's "Use as unavailable page" — the old one a page again, so the space never has two — and its settings
 * choosing the cases it is drawn in, one box each. Captured in both of the builder's themes, and at a phone's width.
 */
const space = () =>
  authorSpace({
    name: 'Café',
    permanentUrl: 'cafe',
    pages: [
      { id: 'home', name: 'Home', slug: '', isDefault: true, body: [heading('Home', { id: 'home-title' })] },
      {
        id: 'down',
        name: 'Back soon',
        type: 'unavailable',
        unavailableWhen: ['serverDown', 'providerFailed'],
        body: [heading('Back in a moment', { id: 'down-title' })]
      },
      { id: 'later', name: 'Later', slug: 'later', body: [heading('Later', { id: 'later-title' })] },
      {
        id: 'checkout',
        name: 'Checkout',
        slug: 'checkout',
        body: [
          apiContainer({
            id: 'payments',
            runtime: 'server',
            essential: true,
            query: 'https://payments.example.com/prices',
            method: 'get',
            children: [paragraph('Today’s prices', { id: 'prices' })]
          })
        ]
      }
    ]
  });

const UNAVAILABLE =
  'The unavailable page: shown in place of a page, with status 503, when the space cannot be served. Its settings say in which cases';

const SCENARIOS = [
  'The server cannot be reached',
  'The platform cannot read the space',
  'An essential provider failed',
  'An essential provider was too slow'
];

const openPanel = async (page: Page, name: 'Pages' | 'Layers') => {
  const button = page.getByRole('button', { name, exact: true });
  await expect(button).toBeVisible({ timeout: 60_000 });
  if ((await button.getAttribute('aria-pressed')) !== 'true') {
    await button.click();
  }
};

describeTarget('builder', subject => {
  test.use({ mockSpace: space() });

  test('marks the unavailable page, and makes another one it, the old one a page again', async ({ page, capture }) => {
    test.skip(!isMockBackend(), 'the live backend serves a space this spec knows nothing about');

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(subject.origin, { waitUntil: 'domcontentloaded' });
    await openPanel(page, 'Pages');

    const badge = page.getByRole('img', { name: UNAVAILABLE, exact: true });
    const row = (name: string) => page.locator('a').filter({ hasText: new RegExp(`^${name}`) });
    await expect(badge).toHaveCount(1);
    await expect(row('Back soon').getByRole('img', { name: UNAVAILABLE })).toBeVisible();
    await capture('back-soon-is-unavailable');

    await row('Later').hover();
    await page.getByRole('button', { name: 'More about Later' }).click();
    await page.getByRole('menuitem', { name: 'Use as unavailable page' }).click();
    await expect(
      page.getByText(/Back soon.{1,2} the unavailable page until now, becomes an ordinary page again/)
    ).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Use as unavailable page' }).click();

    await expect(row('Later').getByRole('img', { name: UNAVAILABLE })).toBeVisible();
    await expect(badge).toHaveCount(1);
  });

  test('says the cases the page is drawn in, a box each, and changes them', async ({ page, capture }) => {
    test.skip(!isMockBackend(), 'the live backend serves a space this spec knows nothing about');
    // Two loads of the builder, one per theme, each with a capture (as `pageSettings.spec.ts`).
    test.slow();

    for (const theme of ['dark', 'light']) {
      await page.context().addCookies([{ name: 'builder-theme', value: theme, url: subject.origin }]);
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(subject.origin, { waitUntil: 'domcontentloaded' });
      // The page opened from the Pages tree, then its own layer, by its id: the top bar names the page too.
      await openPanel(page, 'Pages');
      await page
        .locator('a')
        .filter({ hasText: /^Back soon/ })
        .click();
      await openPanel(page, 'Layers');
      await page.getByText('down', { exact: true }).click();
      await page.getByRole('tab', { name: 'Settings', exact: true }).click();
      await expect(page.getByText('Shown when', { exact: true })).toBeVisible();
      const box = (label: string) => page.getByRole('checkbox', { name: label });
      await expect(box(SCENARIOS[0])).toBeChecked();
      await expect(box(SCENARIOS[1])).not.toBeChecked();
      await expect(box(SCENARIOS[2])).toBeChecked();
      await expect(box(SCENARIOS[3])).not.toBeChecked();
      // What the provider cases are about: the providers marked essential, and where each is.
      await expect(page.getByText('Essential providers', { exact: true })).toBeVisible();
      await expect(page.getByText(/on Checkout/)).toBeVisible();
      await capture(`unavailable-settings-${theme}`);
    }

    const box = (label: string) => page.getByRole('checkbox', { name: label });
    await box(SCENARIOS[1]).click();
    await expect(box(SCENARIOS[1])).toBeChecked();

    // None ticked: the page is never drawn, and the panel says so and what to do.
    await box(SCENARIOS[0]).click();
    await box(SCENARIOS[1]).click();
    await box(SCENARIOS[2]).click();
    await expect(page.getByText('In none: the page is never drawn. Tick one, or make it a page.')).toBeVisible();
    await capture('unavailable-settings-none');
  });
});
