import { shownCopy } from './act';
import { FIELD, targetOf } from './page';

import type { Copy } from './act';
import type { E2eElement, E2ePage, PageWindow } from './page';
import type { Box } from './position';
import type { Schema, SignedInTestAccount } from '@plitzi/sdk-shared';

/** What a step reads of the page before it acts or holds: where its element is, what that element shows, its state. */

/** Where a step's element is: a CSS selector, and which of what it finds (`Copy`: the first shown when none). */
export interface Located {
  selector: string;
  copy: Copy;
}

export interface StepPlay {
  /** Where `goto` opens a path: the space's origin. */
  origin: string;
  /** Whether the page's clock is held: `tick` moves it only then. */
  clockHeld: boolean;
  /** The test account it plays as, said again after every load: a load forgets it. */
  account?: SignedInTestAccount;
  /** The document an `expect-check` is read from. */
  space?: Schema;
  /** How long an expectation is held before it fails, in ms. 5 s. */
  expectMs?: number;
  /** Ends the wait of an expectation still looking: whoever plays it asked it to stop. */
  signal?: AbortSignal;
  /** Where a step's element is — a journey's by its id (`targetOf`); a page command's by its name or a selector. */
  locate?: (target: string) => Promise<Located | { problem: string }>;
  /** What is said of an element not on the page — how else to name it, what makes it: a page command's hint. */
  notOnPage?: (target: string) => Promise<string>;
}

export const NO_BRIDGE =
  "the page has no window.__plitzi — the SDK's dev tools put it there in debug mode: the space's state is read and set through it";

/** What the page says of one element, read in the page: found, shown, its words, an attribute, a property, its box. */
export interface ElementRead {
  found: boolean;
  shown: boolean;
  text: string;
  attribute: string | null;
  style: string;
  box: Box | null;
}

/**
 * Runs in the page, on the element its driver found — any selector it reads, `:has-text()` too — so it is self-contained:
 * whether a visitor sees it, its words, an attribute, a property, its box.
 */
function readNodeInPage(
  node: Element,
  { attribute, property }: { attribute: string | null; property: string | null }
): Omit<ElementRead, 'found'> {
  const rect = node.getBoundingClientRect();
  const view = node.ownerDocument.defaultView;

  return {
    shown:
      node.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && rect.width > 0 && rect.height > 0,
    text: node.textContent.replace(/\s+/g, ' ').trim(),
    attribute: attribute === null ? null : node.getAttribute(attribute),
    style: property === null || !view ? '' : view.getComputedStyle(node).getPropertyValue(property),
    box: { x: rect.x + (view?.scrollX ?? 0), y: rect.y + (view?.scrollY ?? 0), width: rect.width, height: rect.height }
  };
}

/** What the dev tools' page bridge answers (`window.__plitzi`, debug mode): the state, a source, set or read. */
export const bridge = (
  page: E2ePage,
  call: { method: string; args: unknown[] }
): Promise<{ answer: unknown } | 'none'> =>
  page.evaluate(({ method, args }: { method: string; args: unknown[] }, view: PageWindow = window) => {
    const inspector: unknown = Reflect.get(view, '__plitzi');
    const fn: unknown =
      typeof inspector === 'object' && inspector !== null ? Reflect.get(inspector, method) : undefined;
    if (typeof fn !== 'function') {
      return 'none' as const;
    }

    const answer: unknown = Reflect.apply(fn, inspector, args);

    return { answer };
  }, call);

/** Where the page is: its path and query, as a link to it is written. */
export const whereNow = (page: E2ePage): Promise<string> =>
  page.address
    ? Promise.resolve(page.address())
    : page.evaluate(
        (_arg: undefined, view: PageWindow = window) => `${view.location.pathname}${view.location.search}`,
        undefined
      );

/** Where a step's element is, the way the player names elements: by id when it says no other. */
export const located = (ctx: StepPlay, target: string): Promise<Located | { problem: string }> =>
  ctx.locate ? ctx.locate(target) : Promise.resolve(targetOf(target));

/**
 * The element a target names, to be read: the copy a press would act on — the one named, else the first shown — or,
 * shown nowhere, the one named or the first.
 */
const elementOf = async (
  page: E2ePage,
  ctx: StepPlay,
  target: string
): Promise<{ element: E2eElement } | { absent: true } | { problem: string }> => {
  const where = await located(ctx, target);
  if ('problem' in where) {
    return where;
  }

  const found = await shownCopy(page, where.selector, where.copy);
  if ('absent' in found || 'element' in found) {
    return found;
  }

  const all = page.locator(where.selector);

  return {
    element: where.copy === undefined ? all.first() : where.copy === 'last' ? all.last() : all.nth(where.copy - 1)
  };
};

/** What the page says of the element a target names. */
export const readOf = async (
  page: E2ePage,
  ctx: StepPlay,
  target: string,
  { attribute = null, property = null }: { attribute?: string | null; property?: string | null } = {}
): Promise<ElementRead | { problem: string }> => {
  const found = await elementOf(page, ctx, target);
  if ('problem' in found) {
    return found;
  }

  return 'absent' in found
    ? { found: false, shown: false, text: '', attribute: null, style: '', box: null }
    : { found: true, ...(await found.element.evaluate(readNodeInPage, { attribute, property })) };
};

/** How many of an element a visitor sees. */
export const shownCount = async (
  page: E2ePage,
  ctx: StepPlay,
  target: string
): Promise<number | { problem: string }> => {
  const where = await located(ctx, target);
  if ('problem' in where) {
    return where;
  }

  const all = page.locator(where.selector);
  const read = await Promise.all(
    Array.from({ length: await all.count() }, (_none, index) =>
      all.nth(index).evaluate(readNodeInPage, { attribute: null, property: null })
    )
  );

  return read.filter(each => each.shown).length;
};

/** What a control says of itself: what it holds, each way it reads, whether it is off, and whether it is on. */
interface ControlRead {
  /** What its field holds: the value, and a choice's own words. None for what is no field, or one that is on or off. */
  values: string[] | null;
  disabled: boolean;
  /** None for what is neither on nor off. */
  checked: boolean | null;
}

/**
 * Runs in the page, on the element a step names: the control it is, or the one it holds — a form's control draws its
 * own field, a switch its button. Self-contained, as `readNodeInPage` is.
 */
function readControlInPage(node: Element, { field, control }: { field: string; control: string }): ControlRead {
  const inside = (selector: string): Element[] =>
    node.matches(selector) ? [node] : Array.from(node.querySelectorAll(selector));
  const marks = ['aria-checked', 'aria-pressed', 'aria-selected'];
  const boxes = inside('input[type="checkbox"], input[type="radio"]');
  const marked = inside(marks.map(mark => `[${mark}]`).join(', ')).at(0);
  const used = inside(control).at(0) ?? node;
  const radios = boxes.filter(box => box.getAttribute('type') === 'radio');
  const typed = inside(field).filter(each => !boxes.includes(each));
  // Several choices are one field: what it holds is the choice made.
  const held = typed.at(0) ?? radios.find(radio => radio.matches(':checked'));
  const value: unknown = held ? Reflect.get(held, 'value') : undefined;
  const words =
    held?.localName === 'select'
      ? (held.querySelector('option:checked')?.textContent ?? '')
      : held && radios.includes(held)
        ? (held.closest('label')?.textContent ?? '')
        : '';

  return {
    values: held
      ? [typeof value === 'string' ? value : held.textContent, ...(words ? [words.replace(/\s+/g, ' ').trim()] : [])]
      : radios.length > 0
        ? ['']
        : null,
    disabled: used.matches(':disabled') || used.closest('[aria-disabled="true"]') !== null,
    checked:
      boxes.length > 0
        ? boxes.some(box => box.matches(':checked'))
        : marked
          ? marks.some(mark => marked.getAttribute(mark) === 'true')
          : null
  };
}

/** What a visitor uses, as a selector: a button, a link, a field. */
export const CONTROL =
  'button, input, textarea, select, [role="button"], [contenteditable=""], [contenteditable="true"], a';

/** What an element of a page at hand shows, and what the control it is or holds says of itself: as a step reads them. */
export const readElement = (node: Element): { shown: boolean; text: string } & ControlRead => {
  const { shown, text } = readNodeInPage(node, { attribute: null, property: null });

  return { shown, text, ...readControlInPage(node, { field: FIELD, control: CONTROL }) };
};

/** What the control an element is, or holds, says of itself. */
export const controlOf = async (
  page: E2ePage,
  ctx: StepPlay,
  target: string
): Promise<ControlRead | { absent: true } | { problem: string }> => {
  const found = await elementOf(page, ctx, target);

  return 'element' in found ? found.element.evaluate(readControlInPage, { field: FIELD, control: CONTROL }) : found;
};
