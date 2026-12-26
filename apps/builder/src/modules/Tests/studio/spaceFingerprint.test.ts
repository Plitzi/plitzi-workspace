import { describe, expect, it } from 'vitest';

import { authorSpace, container, heading, withElement } from '@plitzi/sdk-authoring';

import { spaceFingerprint } from './spaceFingerprint';

import type { SpaceSpec } from '@plitzi/sdk-authoring';

const layout = { id: 'site', slot: 'site-main' };
const spec: SpaceSpec = {
  name: 'Shop',
  permanentUrl: 'shop',
  classes: {
    shared: { color: '#111111' },
    'cart-only': { color: '#222222' },
    'worn-by-none': { color: '#333333' }
  },
  layouts: [{ id: 'site', body: [heading('Shop', { id: 'site-title' }), container({ id: 'site-main' })] }],
  pages: [
    { id: 'home', name: 'Home', slug: '', layout, body: [heading('Hi', { id: 'title', class: 'shared' })] },
    {
      id: 'cart',
      name: 'Cart',
      slug: 'cart',
      layout,
      body: [container({ class: 'shared', children: [heading('Cart', { id: 'cart-title', class: 'cart-only' })] })]
    }
  ]
};
const { schema, style } = authorSpace(spec);

/** What each test would be told of a change: whether it still is of the space it was played on. */
const heldAfter = (edited: SpaceSpec) => {
  const [was, now] = [
    spaceFingerprint(schema, style),
    spaceFingerprint(authorSpace(edited).schema, authorSpace(edited).style)
  ];
  const holds = (pages?: string[]) => was(pages) === now(pages);

  return { home: holds(['home']), cart: holds(['cart']), both: holds(['home', 'cart']), whole: holds() };
};

const withClass = (name: string, color: string): SpaceSpec => ({
  ...spec,
  classes: { ...spec.classes, [name]: { color } }
});

const ALL = { home: true, cart: true, both: true, whole: true };
const NONE = { home: false, cart: false, both: false, whole: false };
const ONLY_HOME = { ...NONE, home: true };

describe('what tells a space from the same one changed', () => {
  it('is the same for the same space read again, its keys in another order, and with other tests', () => {
    const print = spaceFingerprint(schema, style)();
    const reversed = Object.fromEntries(Object.entries(structuredClone(schema)).reverse()) as typeof schema;

    expect(spaceFingerprint(reversed, structuredClone(style))()).toBe(print);
    expect(spaceFingerprint({ ...schema, tests: { e2e: [] } }, { ...style, cache: 'p{}' })()).toBe(print);
    expect(heldAfter(spec)).toEqual(ALL);
  });

  it('is the same for a test that did not go through the page changed, and another for one that did', () => {
    expect(heldAfter(withElement(spec, 'cart-title', { attributes: { content: 'Your cart' } }))).toEqual(ONLY_HOME);

    const [home, cart] = spec.pages;
    const added = { ...cart, body: [...cart.body, heading('More', { id: 'cart-more' })] };
    expect(heldAfter({ ...spec, pages: [home, added] })).toEqual(ONLY_HOME);
  });

  it('is another for every test once what the pages share changes: a layout, or how a page is reached', () => {
    expect(heldAfter(withElement(spec, 'site-title', { attributes: { content: 'The shop' } }))).toEqual(NONE);

    const [home, cart] = spec.pages;
    expect(heldAfter({ ...spec, pages: [home, { ...cart, slug: 'basket' }] })).toEqual(NONE);
  });

  it('leaves out the classes of the pages not gone through alone, never one nobody wears', () => {
    expect(heldAfter(withClass('cart-only', '#abcdef'))).toEqual(ONLY_HOME);
    expect(heldAfter(withClass('shared', '#abcdef'))).toEqual(NONE);
    expect(heldAfter(withClass('worn-by-none', '#abcdef'))).toEqual(NONE);
  });

  it('is another once a style of the whole space changes', () => {
    const mode = style.mode === 'desktop-first' ? 'mobile-first' : 'desktop-first';

    expect(spaceFingerprint(schema, { ...style, mode })(['home'])).not.toBe(spaceFingerprint(schema, style)(['home']));
  });

  it('knows a page by its id, in whichever order they were gone through, and one that is gone as a change', () => {
    const print = spaceFingerprint(schema, style);
    const { cart: _cart, ...flat } = schema.flat;

    expect(print(['cart', 'home'])).toBe(print(['home', 'cart']));
    expect(spaceFingerprint({ ...schema, flat }, style)(['cart'])).not.toBe(print(['cart']));
  });
});
