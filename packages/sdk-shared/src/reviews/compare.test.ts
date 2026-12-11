import { describe, expect, it } from 'vitest';

import { isCompareCommand, isCompareMode, isCompareReport } from './compare';

describe('comparing two versions of a page', () => {
  it('is a frame opened for it, and nothing else', () => {
    expect(isCompareMode('?plitzi-compare=1&x=2')).toBe(true);
    expect(isCompareMode('?plitzi-compare=0')).toBe(false);
    expect(isCompareMode('')).toBe(false);
  });

  it('takes only the messages it knows, whole', () => {
    expect(isCompareCommand({ type: 'plitzi-compare:highlight', elementIds: ['hero'] })).toBe(true);
    expect(isCompareCommand({ type: 'plitzi-compare:highlight', elementIds: [1] })).toBe(false);
    expect(isCompareCommand({ type: 'plitzi-compare:scroll', x: 0, y: Number.NaN })).toBe(false);
    expect(isCompareReport({ type: 'plitzi-compare:scrolled', x: 0, y: 120 })).toBe(true);
    expect(isCompareReport({ type: 'something-else' })).toBe(false);
  });
});
