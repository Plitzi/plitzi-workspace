import { existsSync } from 'node:fs';

import { isMockBackend } from '../../backend';
import { describeTarget, expect, test } from '../../fixtures';
import { openPanel } from '../../helpers/panels';

import type { Page } from '@playwright/test';

/**
 * How the builder looks, against the pictures kept of it: what no assertion on a role or a text notices — a rail whose
 * icons lost their order, a panel grey on grey in one theme, a view that no longer fits a small laptop.
 *
 * The pictures are one kind of machine's, since each draws letters its own way (`looks.spec.ts-snapshots/`, named by
 * platform): where there are none for this one, it says so and is skipped. After changing the look on purpose:
 * `yarn e2e --project=builder looks --update-snapshots`, and look at what changed before keeping it.
 */
/** What is pictured of the builder: a panel beside the page, or a view in its place. */
const VIEWS = ['Elements', 'Pages', 'Variables and Feature flags', 'Settings'] as const;

/** On a small laptop, where the rail is its icons alone: one of each kind. */
const SMALL = ['Elements', 'Settings'] as const;

const SIZES = [
  { name: 'wide', width: 1440, height: 900, views: VIEWS },
  { name: 'small', width: 1100, height: 640, views: SMALL }
];

/** What `--update-snapshots` asks for: anything else — Playwright's own default too — only compares. */
const TAKES_PICTURES: ReadonlySet<string> = new Set(['all', 'changed', 'missing']);

const pictureOf = (theme: string, size: string, view: string): string =>
  `${theme}-${size}-${view.split(' ')[0].toLowerCase()}.png`;

/** Its letters and its icons drawn: a picture taken before them is of another builder. */
const lettersDrawn = (page: Page): Promise<void> => page.evaluate(() => document.fonts.ready.then(() => undefined));

describeTarget('builder', subject => {
  for (const theme of ['light', 'dark']) {
    for (const { name, width, height, views } of SIZES) {
      test(`looks as it was left: ${theme}, ${name}`, async ({ page }, testInfo) => {
        test.skip(!isMockBackend(), 'the live backend serves a space of its own');
        test.skip(
          !existsSync(testInfo.snapshotPath(pictureOf(theme, name, views[0]))) &&
            !TAKES_PICTURES.has(testInfo.config.updateSnapshots),
          `no pictures of the builder on ${process.platform}: --update-snapshots takes them`
        );
        test.slow();

        await page.context().addCookies([{ name: 'builder-theme', value: theme, url: subject.origin }]);
        await page.setViewportSize({ width, height });
        await page.goto(subject.origin, { waitUntil: 'domcontentloaded' });
        for (const view of views) {
          const button = page
            .getByRole('navigation', { name: 'Panels', exact: true })
            .getByRole('button', { name: view, exact: true });
          await expect(button).toBeVisible({ timeout: 60_000 });
          if ((await button.getAttribute('aria-pressed')) !== 'true') {
            await openPanel(page, view);
          }

          await expect(button).toHaveAttribute('aria-pressed', 'true');
          await page.mouse.move(width / 2, 2);
          await lettersDrawn(page);
          await expect(page).toHaveScreenshot(pictureOf(theme, name, view), { maxDiffPixelRatio: 0.002 });
        }
      });
    }
  }
});
