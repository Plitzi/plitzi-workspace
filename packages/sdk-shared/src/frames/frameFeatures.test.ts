import { describe, expect, it } from 'vitest';

import { frameFeaturesOf } from './frameFeatures';

describe('what a frame may use', () => {
  it('keeps what a player needs, each once, and sets the rest apart', () => {
    expect(frameFeaturesOf('autoplay; encrypted-media, Fullscreen; autoplay')).toEqual({
      kept: ['autoplay', 'encrypted-media', 'fullscreen'],
      refused: []
    });
    expect(frameFeaturesOf("camera; fullscreen 'self'; geolocation")).toEqual({
      kept: ['fullscreen'],
      refused: ['camera', 'geolocation']
    });
    expect(frameFeaturesOf('')).toEqual({ kept: [], refused: [] });
  });
});
