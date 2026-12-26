import { describeTarget, expect, test } from '../../fixtures';

/**
 * A window lower than what a dialog holds — a laptop with its browser's bars, a zoomed page: the dialog stays inside it,
 * its title and its close button on screen, and what it holds scrolls.
 */
describeTarget('builder', subject => {
  test('keeps a dialog taller than the window inside it', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 420 });
    await page.goto(`${subject.origin}/`);
    await expect(page.getByText('Publish')).toBeVisible({ timeout: 60_000 });
    await page.keyboard.press('?');

    const dialog = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
    const title = dialog.getByText('Keyboard shortcuts', { exact: true });
    await expect(title).toBeInViewport({ ratio: 1 });

    const last = dialog.locator('kbd').last();
    await expect(last).not.toBeInViewport();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport({ ratio: 1 });
    await expect(title).toBeInViewport({ ratio: 1 });
  });
});
