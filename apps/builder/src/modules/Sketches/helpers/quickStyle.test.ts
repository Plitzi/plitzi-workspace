import { describe, expect, it } from 'vitest';

import { fontChoicesOf, nextSize } from './quickStyle';

describe('the floating tools’ sizes', () => {
  it('step to the next size up or down, held to the ends', () => {
    expect(nextSize(16, 1)).toBe(18);
    expect(nextSize(17, -1)).toBe(16);
    expect(nextSize(128, 1)).toBe(128);
    expect(nextSize(10, -1)).toBe(10);
  });
});

describe('fontChoicesOf', () => {
  it('offers the space’s fonts after “Space font”, and keeps a font the words have that the space does not', () => {
    expect(fontChoicesOf(['Inter', 'Lora'], undefined).map(choice => choice.value)).toEqual(['', 'Inter', 'Lora']);
    expect(fontChoicesOf(['Inter'], 'Comic Neue').map(choice => choice.label)).toEqual([
      'Space font',
      'Inter',
      'Comic Neue'
    ]);
    expect(fontChoicesOf(['Inter'], 'Inter')).toHaveLength(2);
  });
});
