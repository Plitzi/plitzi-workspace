import { describe, expect, it } from 'vitest';

import { sameSecret } from './sameSecret';

describe('sameSecret', () => {
  it('holds for the same value alone', () => {
    expect(sameSecret('a-secret', 'a-secret')).toBe(true);
    expect(sameSecret('ñandú ☕', 'ñandú ☕')).toBe(true);
    expect(sameSecret('a-secret', 'a-secreT')).toBe(false);
    expect(sameSecret('', 'a-secret')).toBe(false);
  });

  it('answers for values of different lengths, which `timingSafeEqual` throws on', () => {
    expect(sameSecret('a', 'a-secret')).toBe(false);
    expect(sameSecret('a-secret-and-more', 'a-secret')).toBe(false);
  });
});
