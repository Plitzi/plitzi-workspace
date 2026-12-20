import { authorSpace, container, styles, text } from '@plitzi/sdk-authoring';

import { describeTarget, expect, test } from '../../fixtures';

/**
 * The Usages panel: its kinds as tabs that say how many there are, and a long list narrowed and ordered rather than
 * scrolled — what nothing uses, the width a class has rules at, by name or by how much each is used.
 */

const card = styles('card', { css: { desktop: { padding: '24px' }, mobile: { padding: '12px' } } });
const btn = styles('btn', { css: { desktop: { 'font-weight': 600 } } });
const hero = styles('hero', { css: { desktop: { 'font-size': '48px' }, mobile: { 'font-size': '32px' } } });
const old = styles('old', { css: { desktop: { color: 'red' } } });

const usagesSpace = () =>
  authorSpace({
    name: 'usages-panel',
    permanentUrl: 'usages-panel',
    classes: { card, btn, hero, old },
    pages: [
      {
        id: 'usages-page',
        name: 'Home',
        slug: '',
        body: [
          text({ id: 'title', content: 'Hello', class: hero }),
          container({ id: 'one', class: card, children: [text({ id: 'a', content: 'A', class: btn })] }),
          container({ id: 'two', class: card, children: [text({ id: 'b', content: 'B', class: btn })] }),
          container({ id: 'three', class: card, children: [text({ id: 'c', content: 'C' })] })
        ]
      }
    ]
  });

describeTarget('builder', subject => {
  test.use({ mockSpace: usagesSpace(), allowedConsoleErrors: [] });

  test('says its kinds as tabs, and narrows and orders a list instead of scrolling it', async ({ page, capture }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(subject.origin, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Usages', exact: true }).click({ timeout: 60_000 });

    const kinds = page.getByRole('tablist', { name: 'What to find the uses of' });
    await expect(kinds.getByRole('tab')).toHaveCount(4);
    await kinds.getByRole('tab', { name: /Classes/ }).click();
    await expect(kinds.getByRole('tab', { name: /Classes/ })).toHaveAttribute('aria-selected', 'true');
    await capture('usages-classes');

    const rows = page.locator('#builder-sidebar-left, body').getByRole('button', { name: /^(card|btn|hero|old)\b/ });
    const listed = async () =>
      (await rows.allInnerTexts()).map(row => row.split(/\s/)[0]).filter(name => /^(card|btn|hero|old)$/.test(name));

    await expect.poll(listed).toEqual(['btn', 'card', 'hero', 'old']);

    // At a width: the classes with rules for a phone.
    await page.getByRole('combobox', { name: 'Rules at' }).selectOption('mobile');
    await expect.poll(listed).toEqual(['card', 'hero']);

    // Ordered by how much each is used, every width again.
    await page.getByRole('combobox', { name: 'Rules at' }).selectOption('all');
    await page.getByRole('combobox', { name: 'Order' }).selectOption('mostUsed');
    await expect.poll(listed).toEqual(['card', 'btn', 'hero', 'old']);

    // What nothing uses.
    await page
      .getByRole('group', { name: 'Show' })
      .getByRole('button', { name: /^Unused/ })
      .click();
    await expect.poll(listed).toEqual(['old']);
    await capture('usages-classes-unused');
  });
});
