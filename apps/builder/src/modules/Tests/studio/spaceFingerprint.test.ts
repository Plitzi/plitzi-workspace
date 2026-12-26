import { describe, expect, it } from 'vitest';

import { authorSpace, heading, singlePageSpace, withElement } from '@plitzi/sdk-authoring';

import { spaceFingerprint } from './spaceFingerprint';

const spec = singlePageSpace([heading('Hi', { id: 'title', subType: 'h1' })]);
const { schema, style } = authorSpace(spec);

describe('what tells a space from the same one changed', () => {
  it('is the same for the same space read again, its keys in another order, and with other tests', () => {
    const print = spaceFingerprint(schema, style);
    const reversed = Object.fromEntries(Object.entries(structuredClone(schema)).reverse()) as typeof schema;

    expect(spaceFingerprint(reversed, structuredClone(style))).toBe(print);
    expect(spaceFingerprint({ ...schema, tests: { e2e: [] } }, { ...style, cache: 'p{}' })).toBe(print);
  });

  it('is another once an element or a style changes', () => {
    const print = spaceFingerprint(schema, style);
    const edited = authorSpace(withElement(spec, 'title', { attributes: { content: 'Changed' } }));

    expect(spaceFingerprint(edited.schema, style)).not.toBe(print);
    expect(
      spaceFingerprint(schema, { ...style, mode: style.mode === 'desktop-first' ? 'mobile-first' : 'desktop-first' })
    ).not.toBe(print);
  });
});
