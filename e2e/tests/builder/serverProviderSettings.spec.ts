import { apiContainer, authorSpace, paragraph } from '@plitzi/sdk-authoring';

import { describeTarget, expect, isMockBackend, test } from '../../fixtures';

/**
 * A server provider's settings: how long the page waits for its data — up to 500 ms, never, always — beside where the
 * data comes from, and gone with the server once the provider asks from the browser. Captured in both themes.
 */
const space = () =>
  authorSpace({
    name: 'Server provider',
    permanentUrl: 'server-provider',
    pages: [
      {
        id: 'home',
        name: 'Home',
        slug: '',
        isDefault: true,
        body: [
          apiContainer({
            id: 'stars',
            runtime: 'server',
            action: 'github-stars',
            children: [paragraph('', { id: 'stars-count', bind: { content: 'stars.label' } })]
          })
        ]
      }
    ]
  });

describeTarget('builder', subject => {
  test.use({ mockSpace: space() });

  test('says how long the page waits for a server provider, and only for one', async ({ page, capture }) => {
    test.skip(!isMockBackend(), 'the live backend serves a space this spec knows nothing about');
    test.slow();

    for (const theme of ['dark', 'light']) {
      await page.context().addCookies([{ name: 'builder-theme', value: theme, url: subject.origin }]);
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(subject.origin, { waitUntil: 'domcontentloaded' });
      const layers = page.getByRole('button', { name: 'Layers', exact: true });
      await expect(layers).toBeVisible({ timeout: 60_000 });
      if ((await layers.getAttribute('aria-pressed')) !== 'true') {
        await layers.click();
      }

      // The page's branch starts folded: opened, the provider is a row of it.
      const home = page.locator('[role="treeitem"][data-id="home"]');
      if ((await home.getAttribute('aria-expanded')) !== 'true') {
        await home.getByLabel('Expand').click();
      }

      await page.locator('[role="treeitem"][data-id="stars"]').click();
      await page.getByRole('tab', { name: 'Settings', exact: true }).click();
      const waits = page.getByLabel('Wait for its data');
      await expect(waits).toBeVisible();
      await expect(waits).toHaveValue('');
      await expect(waits.locator('option')).toHaveText(['Up to 500 ms', 'Never: load it after the page', 'Always']);
      await capture(`server-provider-settings-${theme}`);
    }

    await page.getByLabel('Data source').selectOption('client');
    await expect(page.getByLabel('Wait for its data')).toHaveCount(0);
  });
});
