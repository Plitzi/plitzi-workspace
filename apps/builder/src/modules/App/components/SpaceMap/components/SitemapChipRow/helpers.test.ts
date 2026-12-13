import { describe, expect, it } from 'vitest';

import { chipsThatFit, MORE_ROOM } from './helpers';

const chip = (width: number) => ({ width, says: `${String(width)} px` });

describe('chipsThatFit', () => {
  it('keeps every chip where they all fit, and counts no gap for one that draws nothing', () => {
    expect(chipsThatFit([chip(50), chip(0), chip(60)], 116, 6)).toBe(3);
  });

  it('keeps those that leave room for the count of the rest', () => {
    // 50 + 6 + 60 = 116, and the count's 6 + 34 after it: 156 fits 160; a third does not.
    expect(chipsThatFit([chip(50), chip(60), chip(70)], 116 + 6 + MORE_ROOM + 4, 6)).toBe(2);
    expect(chipsThatFit([chip(50), chip(60), chip(70)], 80, 6)).toBe(0);
  });
});
