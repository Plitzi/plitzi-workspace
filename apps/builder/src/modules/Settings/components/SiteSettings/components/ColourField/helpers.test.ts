import { describe, expect, it } from 'vitest';

import { pickerValueOf } from './helpers';

describe('pickerValueOf', () => {
  it('opens the picker on the colour typed when it can show it, and on black otherwise', () => {
    expect(pickerValueOf('#FBF7F0')).toBe('#fbf7f0');
    expect(pickerValueOf('#abc')).toBe('#aabbcc');
    expect(pickerValueOf('var(--brand)')).toBe('#000000');
    expect(pickerValueOf('')).toBe('#000000');
  });
});
