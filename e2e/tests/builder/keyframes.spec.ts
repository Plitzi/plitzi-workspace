import { authorSpace, text } from '@plitzi/sdk-authoring';

import { describeTarget, expect, test } from '../../fixtures';

import type { Page } from '@playwright/test';

/** A keyframes in the builder's Animations: each of its frames was a whole style inspector stacked under the last, and
 *  the animation could only be watched looping. Its timeline holds it at any moment, marks each frame, and one frame
 *  is edited at a time — this is that, in the builder, on the space's own keyframes. */

const keyframesSpace = () =>
  authorSpace({
    name: 'keyframes-timeline',
    permanentUrl: 'keyframes-timeline',
    keyframes: { 'e2e-pulse': { from: { opacity: 0 }, '40%': { opacity: 1 }, to: { opacity: 0.5 } } },
    pages: [{ id: 'keyframes-page', name: 'Home', slug: '', body: [text({ id: 'keyframes-text', content: 'Hello' })] }]
  });

/** The stage's square: where it stands in its one animation, and whether it plays. */
const square = (page: Page) =>
  page
    .getByRole('img', { name: /^e2e-pulse, / })
    .locator('div')
    .first()
    .evaluate(element => {
      const [animation] = element.getAnimations();
      const progress = animation?.effect?.getComputedTiming().progress;

      return { state: animation?.playState, at: typeof progress === 'number' ? Math.round(progress * 100) : undefined };
    });

describeTarget('builder', subject => {
  test.use({ mockSpace: keyframesSpace() });

  test('holds a keyframes at any moment, edits one frame at a time, and adds one where it stands', async ({ page }) => {
    await page.goto(subject.origin, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Assets', exact: true }).click({ timeout: 60_000 });
    await page.getByText('Animations', { exact: true }).click();
    await page.getByText('e2e-pulse', { exact: true }).click();

    // One frame open, the first; the others are markers on the timeline.
    await expect(page.getByRole('region', { name: /^Frame at / })).toHaveCount(1);
    await expect(page.getByRole('region', { name: 'Frame at from' })).toBeVisible();

    // A marker picks its frame and takes the preview there, held.
    await page.getByRole('button', { name: 'Frame at 40%', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Frame at 40%' })).toBeVisible();
    const slider = page.getByRole('slider', { name: 'Position in the animation' });
    await expect(slider).toHaveValue('40');
    await expect.poll(() => square(page)).toEqual({ state: 'paused', at: 40 });

    // The slider holds it anywhere; a frame is added there and picked.
    await slider.fill('70');
    await expect.poll(() => square(page)).toEqual({ state: 'paused', at: 70 });
    await page.getByRole('button', { name: 'Add a frame at 70%' }).click();
    await expect(page.getByRole('button', { name: 'Frame at 70%', exact: true })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Frame at 70%' })).toBeVisible();

    // Played, the playhead follows it.
    await page.getByRole('button', { name: 'Play e2e-pulse' }).click();
    await expect.poll(() => square(page).then(state => state.state)).toBe('running');
    await expect.poll(async () => Number(await slider.inputValue()), { timeout: 5_000 }).not.toBe(70);
  });
});
