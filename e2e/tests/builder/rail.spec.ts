import { describeTarget, expect, test } from '../../fixtures';
import { openPanel } from '../../helpers/panels';

/**
 * The builder's rail. A click on one of its buttons added that panel as a closed strip under the open **Elements**:
 * after five clicks, five strips and nothing of what was asked for on screen (plitzi-ui's accordion read its default
 * once, when it mounted). Each click now shows that panel's content; the buttons are named, for a pointer and a
 * screen reader alike.
 */
/** Each rail button by its name, and the title its panel opens with. */
const PANELS: readonly (readonly [string, string])[] = [
  ['Pages', 'Pages'],
  ['Variables and Feature flags', 'Variables'],
  ['Assets', 'Assets'],
  ['Layers', 'Layers'],
  ['Usages', 'Usages'],
  ['Custom CSS', 'Custom CSS'],
  ['State', 'State']
];

describeTarget('builder', subject => {
  test('shows the panel a rail button names, open, at each click', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(subject.origin, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('button', { name: 'Elements', exact: true })).toBeVisible({ timeout: 60_000 });

    for (const [name, title] of PANELS) {
      await openPanel(page, name);
      const button = page.getByRole('button', { name, exact: true });
      await expect(button, `the rail names ${name}`).toBeVisible();

      // The panel open, its header naming it: an accordion item expanded, its content drawn.
      const panel = page.locator('[aria-expanded="true"]').filter({ has: page.getByText(title, { exact: true }) });
      await expect(panel.first(), `${title} opens`).toBeVisible();
      await expect(button, `${title}'s button says it is open`).toHaveAttribute('aria-pressed', 'true');
    }
  });

  test('is its icons alone under 1440 px, each still named', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(subject.origin, { waitUntil: 'domcontentloaded' });
    const rail = page.getByRole('navigation', { name: 'Panels', exact: true });
    const pages = rail.getByRole('button', { name: 'Pages', exact: true });
    await expect(pages.getByText('Pages', { exact: true })).toBeVisible({ timeout: 60_000 });
    const named = await rail.boundingBox();

    await page.setViewportSize({ width: 1439, height: 900 });
    await expect(pages.getByText('Pages', { exact: true })).toBeHidden();
    await expect(pages, 'its tooltip says it').toHaveAttribute('title', /^Pages/);
    const icons = await rail.boundingBox();
    expect(icons?.width, 'the canvas takes the room').toBeLessThan((named?.width ?? 0) - 20);

    // On a small laptop's window every one of them is in sight, the whole views at the foot.
    await page.setViewportSize({ width: 1366, height: 625 });
    for (const button of await rail.getByRole('button').all()) {
      await expect(button).toBeInViewport({ ratio: 1 });
    }

    // The foot stays in sight and nothing sticks out of the narrower rail.
    await expect(rail.getByRole('button', { name: 'Settings', exact: true })).toBeInViewport();
    expect(await rail.evaluate(({ scrollWidth, clientWidth }) => scrollWidth - clientWidth)).toBe(0);
  });

  test('is walked and worked from the keyboard, each button seen as it is reached', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(subject.origin, { waitUntil: 'domcontentloaded' });
    const rail = page.getByRole('navigation', { name: 'Panels', exact: true });
    const buttons = rail.getByRole('button');
    await expect(buttons.first()).toBeVisible({ timeout: 60_000 });

    await buttons.first().focus();
    for (const button of await buttons.all()) {
      await expect(button).toBeFocused();
      const ring = await button.evaluate(element => {
        const { outlineStyle, boxShadow } = getComputedStyle(element);

        return outlineStyle !== 'none' || boxShadow !== 'none';
      });
      expect(ring, `${(await button.getAttribute('title')) ?? 'a button'} shows it has the focus`).toBe(true);
      await page.keyboard.press('Tab');
    }

    const pages = rail.getByRole('button', { name: 'Pages', exact: true });
    await pages.focus();
    await page.keyboard.press('Enter');
    await expect(pages).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Enter');
    await expect(pages).toHaveAttribute('aria-pressed', 'false');
  });

  test('offers a role only what it may do, the lines between groups kept', async ({ page }) => {
    await page.route(
      url => /^api\./.test(url.host) && /^\/spaces\/[^/]+\/entitlements$/.test(url.pathname),
      async route => {
        const headers = {
          'access-control-allow-origin': (await route.request().headerValue('origin')) ?? '*',
          'access-control-allow-credentials': 'true',
          'access-control-allow-headers': 'plitzi-access-token, content-type'
        };
        const body = { access: { role: 'spaceViewer', label: 'Can view', permissions: ['spaceView'] } };
        await route.fulfill(
          route.request().method() === 'OPTIONS'
            ? { status: 204, headers }
            : { status: 200, contentType: 'application/json', headers, body: JSON.stringify(body) }
        );
      }
    );
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(subject.origin, { waitUntil: 'domcontentloaded' });
    const rail = page.getByRole('navigation', { name: 'Panels', exact: true });
    await expect(rail.getByRole('button', { name: 'Pages', exact: true })).toBeVisible({ timeout: 60_000 });
    await expect(rail.getByRole('button', { name: 'Settings', exact: true })).toBeHidden();

    expect(await rail.getByRole('button').evaluateAll(all => all.map(one => one.textContent.trim()))).toEqual([
      'Layers',
      'Pages',
      'Usages',
      'Map'
    ]);
  });
});
