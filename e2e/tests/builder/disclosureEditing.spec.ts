import { authorSpace, disclosure, disclosureSummary, paragraph, text } from '@plitzi/sdk-authoring';

import { describeTarget, expect, test } from '../../fixtures';

/**
 * A disclosure on the canvas while the space is edited. Drawn open the whole time, a services menu floating over the
 * header hid the page under it for as long as anyone — an agent included — worked on anything else. It opens for the
 * work done in it, and closes once the work moves on.
 */

const menuSpace = () =>
  authorSpace({
    name: 'disclosure-editing',
    permanentUrl: 'disclosure-editing',
    pages: [
      {
        id: 'disclosure-page',
        name: 'Home',
        slug: '',
        body: [
          disclosure({
            id: 'services',
            children: [
              disclosureSummary({ id: 'services-summary', children: [text({ content: 'Services' })] }),
              paragraph({ id: 'services-panel', content: 'Every service we offer.' })
            ]
          }),
          paragraph({ id: 'below', content: 'The page under the menu.' })
        ]
      }
    ]
  });

describeTarget('builder', subject => {
  test.use({ mockSpace: menuSpace() });

  test('draws a disclosure closed while the work is elsewhere, and open while it is in it', async ({ page }) => {
    await page.goto(subject.origin, { waitUntil: 'domcontentloaded' });
    const canvas = page.frameLocator('iframe').first();
    const menu = canvas.locator('details[data-plitzi-el="services"]');
    await expect(menu).toBeAttached({ timeout: 60_000 });

    await expect(menu).not.toHaveAttribute('open');
    await expect(canvas.getByText('Every service we offer.')).toBeHidden();

    // Its summary pressed selects it — the work is in it — and what it holds is there to edit.
    await canvas.getByText('Services', { exact: true }).click();
    await expect(menu).toHaveAttribute('open', '');
    await expect(canvas.getByText('Every service we offer.')).toBeVisible();

    // Something else selected, it closes, and the page under it is the page again.
    await canvas.getByText('The page under the menu.').click();
    await expect(menu).not.toHaveAttribute('open');
  });

  // The canvas is another window: an `instanceof HTMLDetailsElement` said false there, and a disclosure opened in the
  // preview read itself closed and closed again at once.
  test('opens and closes a disclosure pressed in the preview, as a visitor does', async ({ page }) => {
    await page.goto(subject.origin, { waitUntil: 'domcontentloaded' });
    const canvas = page.frameLocator('iframe').first();
    const menu = canvas.locator('details[data-plitzi-el="services"]');
    await expect(menu).toBeAttached({ timeout: 60_000 });
    await page.getByTitle('Preview: use the page as a visitor would').click();

    await canvas.getByText('Services', { exact: true }).click();
    await expect(menu).toHaveAttribute('open', '');
    await expect(canvas.getByText('Every service we offer.')).toBeVisible();

    await canvas.getByText('Services', { exact: true }).click();
    await expect(menu).not.toHaveAttribute('open');
  });
});
