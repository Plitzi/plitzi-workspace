import { describe, expect, it } from 'vitest';

import { asFreshVisit, isFreshVisit } from './freshVisit';

describe('a first visit asked for', () => {
  it('is read off the query, and added to an address keeping its own', () => {
    expect(isFreshVisit('?plitzi-visit=fresh')).toBe(true);
    expect(isFreshVisit('?a=1&plitzi-visit=fresh')).toBe(true);
    expect(isFreshVisit('?plitzi-visit=kept')).toBe(false);
    expect(isFreshVisit('')).toBe(false);
    expect(isFreshVisit(undefined)).toBe(false);
    expect(asFreshVisit('https://shop.test/journal?k=1')).toBe('https://shop.test/journal?k=1&plitzi-visit=fresh');
  });
});
