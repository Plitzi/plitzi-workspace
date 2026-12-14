import { describe, expect, it } from 'vitest';

import { nextSize } from './quickStyle';

describe('the floating tools’ sizes', () => {
  it('step to the next size up or down, held to the ends', () => {
    expect(nextSize(16, 1)).toBe(18);
    expect(nextSize(17, -1)).toBe(16);
    expect(nextSize(128, 1)).toBe(128);
    expect(nextSize(10, -1)).toBe(10);
  });
});
