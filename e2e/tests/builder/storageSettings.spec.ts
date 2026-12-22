import { describeTarget, expect, isMockBackend, test } from '../../fixtures';

/**
 * Settings → Storage: what Plitzi keeps of the space's server code, and removing an old version from it — what it frees
 * said before anything goes, and the version live on a domain never one of them. Captured in both of the builder's themes.
 */
describeTarget('builder', subject => {
  test('shows what the storage keeps, and removes an old version of it', async ({ page, capture }) => {
    test.skip(!isMockBackend(), 'removes versions, so never on a real space');
    // A load of the builder for each theme, as `pageSettings.spec.ts`.
    test.slow();

    for (const theme of ['dark', 'light']) {
      await page.context().addCookies([{ name: 'builder-theme', value: theme, url: subject.origin }]);
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(subject.origin, { waitUntil: 'domcontentloaded' });
      const settings = page.getByRole('button', { name: 'Settings', exact: true });
      await expect(settings).toBeVisible({ timeout: 60_000 });
      // The tab opens where it was left: on the second load, on Settings.
      if ((await settings.getAttribute('aria-pressed')) !== 'true') {
        await settings.click();
      }

      await page.getByRole('navigation').getByRole('button', { name: 'Storage', exact: true }).click();

      await expect(page.getByRole('meter', { name: 'Storage used' })).toHaveAttribute('aria-valuenow', '24');
      await expect(page.getByText('Live on shop.example')).toBeVisible();
      await expect(page.getByRole('checkbox', { name: /production v2/ }), 'live on a domain').toHaveCount(0);
      const old = page.getByRole('checkbox', { name: /production v1/ });
      await old.check();
      await expect(page.getByRole('status').filter({ hasText: '1 item chosen, 3 MB freed' })).toBeVisible();
      await capture(`storage-${theme}`);
    }

    await page.getByRole('button', { name: 'Remove', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('This frees 3 MB and cannot be undone.');
    await capture('storage-confirm');
    await dialog.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(page.getByText('Removed 1 item (3 MB).')).toBeVisible();
  });
});
