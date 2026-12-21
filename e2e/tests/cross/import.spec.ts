import { importProbe, importStylesInput, importStylesProbe } from '@plitzi/sdk-authoring';

import { expect, test } from '../../fixtures';

import type { Page } from '@playwright/test';
import type { ImportStyles } from '@plitzi/sdk-authoring';

/**
 * `plitzi page import`'s reading of the rules a page's classes draw, in a real browser: what an agent writing the page
 * again cannot read off the markup — a framework's rules — so it writes them from what the browser computed, not from
 * memory. A framework in miniature: a button whose hover colour is a custom property, a column that fills a phone,
 * a reset every element takes, a heading styled by its card.
 */
const PAGE = `<!doctype html>
<html><head><style>
  *, ::before, ::after { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, sans-serif; color: rgb(33, 37, 41); }
  .row { display: flex; flex-wrap: wrap; justify-content: flex-start; }
  .col { width: 50%; padding: 0 12px; }
  @media (max-width: 767px) { .col { width: 100%; } }
  .btn { --btn-hover-bg: #0b5ed7; display: inline-block; padding: 6px 12px; border: 1px solid transparent; border-radius: 6px;
    background-color: #0d6efd; color: #fff; transition: background-color 0.15s ease-in-out; }
  .btn:hover { background-color: var(--btn-hover-bg); border-color: var(--btn-hover-bg); }
  .card { margin: 0 auto; max-width: 320px; }
  .card h3 { font-size: 24px; margin: 0 0 8px; }
  .menu { list-style: none; margin: 0; padding-left: 0; }
</style></head>
<body>
  <div class="row">
    <div class="col"><a class="btn" href="#">Start</a></div>
    <div class="col"><div class="card"><h3>Pro</h3></div></div>
    <ul class="menu"><li>Home</li></ul>
  </div>
</body></html>`;

const measure = async (page: Page, width: number): Promise<ImportStyles> => {
  await page.setViewportSize({ width, height: 800 });
  await page.setContent(PAGE);

  return page.evaluate(importStylesProbe, importStylesInput());
};

test('reads the rules each set of classes draws, per width, with its states, as styles() takes them', async ({
  page
}) => {
  const desktop = await measure(page, 1440);
  const phone = await measure(page, 390);
  const selectors = Object.fromEntries(desktop.classes.map(entry => [entry.selector, entry]));

  // Sizes as written: a column is half the row, not the pixels it came to; a centred card is `auto`.
  expect(selectors['div.col'].css).toMatchObject({ width: '50%', 'padding-left': '12px', 'padding-right': '12px' });
  expect(selectors['div.card'].css).toMatchObject({ 'max-width': '320px', 'margin-left': 'auto' });
  expect(selectors['div.col'].count).toBe(2);
  // A reset the page makes is said too: a list's indent and margins are the browser's own until a stylesheet says 0.
  expect(selectors['ul.menu'].css).toMatchObject({
    'list-style-type': 'none',
    'padding-left': '0px',
    'margin-top': '0px'
  });
  expect(selectors['.card h3'].css).toMatchObject({ 'margin-top': '0px' });
  // Chromium says `flow-start` for `flex-start`: a value no stylesheet takes.
  expect(selectors['div.row'].css).toMatchObject({ 'justify-content': 'flex-start' });
  // An element with no class of its own, under the nearest that has one.
  expect(selectors['.card h3'].css).toMatchObject({ 'font-size': '24px', 'margin-bottom': '8px' });
  // The state as the stylesheet writes it, its custom property resolved; a shorthand kept whole.
  expect(selectors['a.btn'].states).toEqual({
    hover: { 'background-color': '#0b5ed7', 'border-color': '#0b5ed7' }
  });
  expect(selectors['a.btn'].css).toMatchObject({ display: 'inline-block', 'background-color': 'rgb(13, 110, 253)' });
  // Inherited only where it differs from the parent: the body's colour is the body's.
  expect(selectors.body.css).toMatchObject({ color: 'rgb(33, 37, 41)' });
  expect(selectors['a.btn'].css).toMatchObject({ color: 'rgb(255, 255, 255)' });
  expect(selectors['div.row'].css).not.toHaveProperty('color');

  // The phone's column fills the row; its reset is every element's, at every width.
  const phoneColumn = phone.classes.find(entry => entry.selector === 'div.col');
  expect(phoneColumn?.css).toMatchObject({ width: '100%' });
  expect(desktop.classes.every(entry => entry.css['box-sizing'] === 'border-box')).toBe(true);
  expect(desktop.unread).toBe(0);
});

// A framework's :root declares its whole palette; a page reads a handful. Only those it reads are its tokens.
test('keeps the custom properties of :root the page reads, through the ones they read', async ({ page }) => {
  await page.setContent(`<!doctype html><html><head><style>
    :root { --used: #ff0000; --unused: #00ff00; --chain: var(--deep); --deep: 4px; --stated: #0000ff; --hovered: #111111; }
    .card { color: var(--used); padding: var(--chain); }
    .card:hover { background-color: var(--hovered); }
    .nowhere { color: var(--unused); }
  </style></head><body><div class="card" style="border-color: var(--stated)">Card</div></body></html>`);
  const probe = await page.evaluate(importProbe, { depth: 2 });

  expect(Object.keys(probe.customProperties).toSorted()).toEqual(['chain', 'deep', 'hovered', 'stated', 'used']);
  expect(probe.unusedCustomProperties).toEqual(['unused']);
});
