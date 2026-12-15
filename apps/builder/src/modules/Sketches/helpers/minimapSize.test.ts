import { describe, expect, it } from 'vitest';

import { minimapSizeOf } from './minimapSize';

describe('the minimap’s size', () => {
  it('is whole on a wide sketch and smaller as the sketch narrows', () => {
    expect(minimapSizeOf(1400)).toEqual({ width: 220, height: 140 });
    expect(minimapSizeOf(900)).toEqual({ width: 180, height: 114 });
    expect(minimapSizeOf(600)).toEqual({ width: 148, height: 94 });
  });
});
