import { describe, expect, it } from 'vitest';

import { isPlacing, toolOfKey } from './tools';

describe('the sketch tools', () => {
  it('are picked by their keys, as design tools have them', () => {
    expect(toolOfKey('v')).toBe('select');
    expect(toolOfKey('H')).toBe('hand');
    expect(toolOfKey('t')).toBe('text');
    expect(toolOfKey('r')).toBe('shape');
    expect(toolOfKey('a')).toBe('layer');
    expect(toolOfKey('z')).toBeUndefined();
  });

  it('put something down unless they select or pan', () => {
    expect(isPlacing('select')).toBe(false);
    expect(isPlacing('hand')).toBe(false);
    expect(isPlacing('note')).toBe(true);
    expect(isPlacing('button')).toBe(true);
  });
});
