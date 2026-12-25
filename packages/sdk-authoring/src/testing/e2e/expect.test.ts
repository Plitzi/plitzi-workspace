// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { e2e } from './define';
import { playE2eStep } from './play';
import { createFramePage } from '../frame';

import type { E2ePage } from './page';
import type { E2eExpectation } from '@plitzi/sdk-shared';

/** A page of this document, drawn at an address: what is `hidden` has no box, as jsdom lays nothing out. */
const pageOf = (html: string, address = '/'): E2ePage => {
  document.body.innerHTML = html;
  const none = () => Promise.resolve();

  return createFramePage({
    view: () => window,
    address: () => address,
    goto: () => Promise.resolve(true),
    goBack: () => Promise.resolve(true),
    reload: () => Promise.resolve(true),
    on: () => undefined,
    off: () => undefined,
    route: none,
    clock: { install: none, runFor: none },
    setViewportSize: none,
    emulateMedia: none
  });
};

const readAt = async (page: E2ePage, step: E2eExpectation): Promise<string | undefined> => {
  const played = await playE2eStep(page, step, { origin: 'http://127.0.0.1', clockHeld: false, expectMs: 0 });

  return played && 'problem' in played ? played.problem : undefined;
};

beforeEach(() => {
  const shown = (node: Element) => node.closest('[hidden]') === null;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return shown(this) ? new DOMRect(0, 0, 100, 20) : new DOMRect();
  });
  Object.assign(Element.prototype, {
    checkVisibility(this: Element) {
      return shown(this);
    }
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(Element.prototype, 'checkVisibility');
  document.body.innerHTML = '';
});

describe('how many of an element a visitor sees', () => {
  const rows = '<p data-plitzi-el="row">a</p><p data-plitzi-el="row">b</p><p data-plitzi-el="row" hidden>c</p>';

  it('counts the copies shown, never those hidden', async () => {
    expect(await readAt(pageOf(rows), e2e.expectCount('row', 2))).toBeUndefined();
    expect(await readAt(pageOf(rows), e2e.expectCount('row', 3))).toBe('2 are shown');
    expect(await readAt(pageOf(rows), e2e.expectCount('row', 1, '>='))).toBeUndefined();
    expect(await readAt(pageOf(rows), e2e.expectCount('row', 1, '<='))).toBe('2 are shown');
  });

  it('is none for one the page has not', async () => {
    expect(await readAt(pageOf(''), e2e.expectCount('row', 0))).toBeUndefined();
    expect(await readAt(pageOf(''), e2e.expectCount('row', 1))).toBe('none is shown');
  });
});

describe('what a field holds', () => {
  it('is the text of the field the element is, or holds', async () => {
    const page = pageOf('<div data-plitzi-el="email"><label>Email<input value="ana@example.com" /></label></div>');
    expect(await readAt(page, e2e.expectValue('email', 'ana@example.com'))).toBeUndefined();
    expect(await readAt(page, e2e.expectValue('email', ''))).toBe('it holds "ana@example.com"');
    expect(
      await readAt(pageOf('<textarea data-plitzi-el="note">Hi</textarea>'), e2e.expectValue('note', 'Hi'))
    ).toBeUndefined();
  });

  it('is the option chosen, by its value or as it reads', async () => {
    const page = pageOf(
      '<div data-plitzi-el="size"><select><option value="s">Small</option><option value="l" selected>Large</option></select></div>'
    );
    expect(await readAt(page, e2e.expectValue('size', 'l'))).toBeUndefined();
    expect(await readAt(page, e2e.expectValue('size', 'Large'))).toBeUndefined();
    expect(await readAt(page, e2e.expectValue('size', 'Small'))).toBe('it holds "l"');
  });

  it('is the choice made of several, or nothing before one is', async () => {
    const choices = (made: string) =>
      `<div data-plitzi-el="pay"><label><input type="radio" name="p" value="card" ${made} />Card</label><label><input type="radio" name="p" value="cash" />Cash</label></div>`;
    expect(await readAt(pageOf(choices('checked')), e2e.expectValue('pay', 'card'))).toBeUndefined();
    expect(await readAt(pageOf(choices('checked')), e2e.expectValue('pay', 'Card'))).toBeUndefined();
    expect(await readAt(pageOf(choices('')), e2e.expectValue('pay', ''))).toBeUndefined();
  });

  it('is none of what is no field, and says what to ask of it instead', async () => {
    expect(await readAt(pageOf('<p data-plitzi-el="total">3</p>'), e2e.expectValue('total', '3'))).toContain(
      'expect-text'
    );
    expect(
      await readAt(pageOf('<input data-plitzi-el="terms" type="checkbox" />'), e2e.expectValue('terms', 'on'))
    ).toContain('expect-checked');
    expect(await readAt(pageOf(''), e2e.expectValue('email', 'x'))).toBe('it is not on the page');
  });
});

describe('whether a visitor may use it', () => {
  it('reads the control the element is, or holds', async () => {
    const off = pageOf('<div data-plitzi-el="send"><button disabled>Send</button></div>');
    expect(await readAt(off, e2e.expectDisabled('send'))).toBeUndefined();
    expect(await readAt(off, e2e.expectEnabled('send'))).toBe('it is disabled');
    const on = pageOf('<button data-plitzi-el="send">Send</button>');
    expect(await readAt(on, e2e.expectEnabled('send'))).toBeUndefined();
    expect(await readAt(on, e2e.expectDisabled('send'))).toBe('it can be used');
  });

  it('counts one that says it to a screen reader, and one whose whole form is off', async () => {
    expect(
      await readAt(pageOf('<a data-plitzi-el="next" aria-disabled="true">Next</a>'), e2e.expectDisabled('next'))
    ).toBeUndefined();
    expect(
      await readAt(pageOf('<fieldset disabled><input data-plitzi-el="name" /></fieldset>'), e2e.expectDisabled('name'))
    ).toBeUndefined();
  });
});

describe('whether it is on', () => {
  it('reads a box, a switch, a tab', async () => {
    const box = pageOf('<label data-plitzi-el="terms"><input type="checkbox" checked />I agree</label>');
    expect(await readAt(box, e2e.expectChecked('terms'))).toBeUndefined();
    expect(await readAt(box, e2e.expectUnchecked('terms'))).toBe('it is on');
    for (const mark of ['aria-checked', 'aria-pressed', 'aria-selected']) {
      const toggle = (on: boolean) => pageOf(`<button data-plitzi-el="toggle" ${mark}="${String(on)}">x</button>`);
      expect(await readAt(toggle(true), e2e.expectChecked('toggle'))).toBeUndefined();
      expect(await readAt(toggle(false), e2e.expectChecked('toggle'))).toBe('it is off');
    }
  });

  it('says of anything else that it is neither', async () => {
    expect(await readAt(pageOf('<p data-plitzi-el="total">3</p>'), e2e.expectChecked('total'))).toContain(
      'nothing that is on or off'
    );
  });
});

describe('where the page is', () => {
  it('is the address a visitor reads, as whoever draws the page says it', async () => {
    expect(await readAt(pageOf('', '/thanks?order=3'), e2e.expectPage('/thanks'))).toBeUndefined();
    expect(await readAt(pageOf('', '/basket'), e2e.expectPage('/thanks'))).toBe('the page is /basket');
  });
});
