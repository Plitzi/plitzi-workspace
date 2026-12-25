import { writeValue } from './fields';
import { takesFocus } from './pointer';

import type { PageWindow } from '../e2e';

/**
 * A key pressed on the page of a frame, and what a browser does by default with one: an event a script makes tells the
 * page and does nothing itself, so Tab moved no focus and Enter pressed no button.
 */

const TEXT_FIELD =
  'input:not([type]), input[type="text"], input[type="search"], input[type="email"], input[type="password"], input[type="tel"], input[type="url"], input[type="number"], textarea';

const PRESSED_BY_KEY = 'button, a[href], summary, input[type="button"], input[type="submit"], input[type="reset"]';

const TICKED_BY_SPACE = 'input[type="checkbox"], input[type="radio"]';

const call = (node: Element, method: string): void => {
  const fn: unknown = Reflect.get(node, method);
  if (typeof fn === 'function') {
    Reflect.apply(fn, node, []);
  }
};

/** The next element Tab takes the focus to: in the page's order, those with an order of their own first. */
const nextFocus = (document: Document, back: boolean): Element | undefined => {
  const orderOf = (node: Element): number => Number(node.getAttribute('tabindex') ?? 0) || 0;
  const stops = [...document.querySelectorAll('*')]
    .filter(node => takesFocus(node) && orderOf(node) >= 0 && node.checkVisibility({ visibilityProperty: true }))
    .map((node, index) => ({ node, order: orderOf(node) || Number.MAX_SAFE_INTEGER, index }))
    .sort((a, b) => a.order - b.order || a.index - b.index)
    .map(({ node }) => node);
  const now = document.activeElement ? stops.indexOf(document.activeElement) : -1;
  if (now === -1) {
    return stops.at(back ? -1 : 0);
  }

  return stops.at((now + (back ? -1 : 1)) % stops.length);
};

const valueOf = (field: Element): string => {
  const value: unknown = Reflect.get(field, 'value');

  return typeof value === 'string' ? value : '';
};

/** A character typed, or the last taken away, at the end of a text field. */
const typeInto = (view: PageWindow, field: Element, key: string): void => {
  const text = valueOf(field);
  if (Reflect.get(field, 'readOnly') === true || (key === 'Backspace' && text === '')) {
    return;
  }

  writeValue(field, key === 'Backspace' ? text.slice(0, -1) : `${text}${key === 'Enter' ? '\n' : key}`);
  field.dispatchEvent(
    new view.InputEvent('input', {
      bubbles: true,
      inputType: key === 'Backspace' ? 'deleteContentBackward' : 'insertText',
      data: key === 'Backspace' ? null : key
    })
  );
};

/** What a browser does with a key nothing on the page refused. */
const byDefault = (
  view: PageWindow,
  target: Element,
  key: string,
  held: { shift: boolean; command: boolean }
): void => {
  const { document } = view;
  if (key === 'Tab') {
    const next = nextFocus(document, held.shift);
    if (next) {
      call(next, 'focus');
    }

    return;
  }

  if (held.command) {
    return;
  }

  if (key === 'Escape') {
    const open = [...document.querySelectorAll('dialog[open]')].at(-1);
    if (open?.dispatchEvent(new view.Event('cancel', { cancelable: true }))) {
      call(open, 'close');
    }

    return;
  }

  if (key === 'Enter' && target.localName !== 'textarea' && target.localName === 'input') {
    const form = target.closest('form');
    if (form && !target.matches(PRESSED_BY_KEY)) {
      call(form, 'requestSubmit');

      return;
    }
  }

  if ((key === 'Enter' && target.matches(PRESSED_BY_KEY)) || (key === ' ' && isPressedBySpace(target))) {
    call(target, 'click');

    return;
  }

  if (target.matches(TEXT_FIELD) && (key.length === 1 || key === 'Backspace' || key === 'Enter')) {
    typeInto(view, target, key);
  }
};

/** Space presses a button and ticks a box; on a link it scrolls the page. */
const isPressedBySpace = (target: Element): boolean =>
  target.localName !== 'a' && target.matches(`${PRESSED_BY_KEY}, ${TICKED_BY_SPACE}`);

/** A key or a combination — `Enter`, `Meta+k`, `Shift+Tab` — pressed where the focus is. */
export const pressKey = (view: PageWindow, combination: string): void => {
  const { document } = view;
  const target = document.activeElement ?? document.body;
  // `+` itself is a key: a combination that ends in one names it.
  const parts = combination.endsWith('+')
    ? [...combination.slice(0, -1).split('+').filter(Boolean), '+']
    : combination.split('+');
  const named = parts.at(-1) ?? combination;
  const key = named === 'Space' ? ' ' : named;
  const held = {
    ctrlKey: parts.includes('Control'),
    metaKey: parts.includes('Meta'),
    shiftKey: parts.includes('Shift'),
    altKey: parts.includes('Alt')
  };
  const init = { key, bubbles: true, cancelable: true, composed: true, ...held };
  if (target.dispatchEvent(new view.KeyboardEvent('keydown', init))) {
    byDefault(view, target, key, { shift: held.shiftKey, command: held.ctrlKey || held.metaKey || held.altKey });
  }

  (document.activeElement ?? document.body).dispatchEvent(new view.KeyboardEvent('keyup', init));
};
