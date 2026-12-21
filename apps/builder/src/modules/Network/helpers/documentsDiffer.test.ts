import { describe, expect, it } from 'vitest';

import { documentsDiffer } from './documentsDiffer';

describe('documentsDiffer', () => {
  it('reads what GraphQL answers null as absent, in any order, and leaves the written CSS out', () => {
    const held = { platform: { desktop: { a: { name: 'a', cache: 1 } } }, fonts: [], theme: 'dark', cache: '.a{}' };
    const read = {
      fonts: [],
      platform: { desktop: { a: { cache: 1, params: null, name: 'a' } } },
      id: null,
      cache: ''
    };

    expect(documentsDiffer(held, read)).toBe(false);
  });

  it('says one that has more, less or something else', () => {
    expect(documentsDiffer({ flat: { a: 1 } }, { flat: { a: 1, b: 1 } })).toBe(true);
    expect(documentsDiffer({ flat: { a: 1, b: 1 } }, { flat: { a: 1 } })).toBe(true);
    expect(documentsDiffer({ pages: ['a', 'b'] }, { pages: ['b', 'a'] })).toBe(true);
  });
});
