import { describe, expect, it } from 'vitest';

import { barPlacement } from './barPlacement';

import type { OverlayRect } from './BuilderOverlayHelper';

const rect = (x: number, y: number, width: number, height: number): OverlayRect => ({
  x,
  y,
  width,
  height,
  scrollX: 0,
  scrollY: 0,
  innerWidth: 900,
  innerHeight: 700,
  scale: 1,
  rounded: { width, height }
});

describe('where the bar of what is selected goes', () => {
  it('is above the element, whatever its size: never over it', () => {
    expect(barPlacement(rect(100, 200, 73, 36))).toEqual({ side: 'above', shift: 0 });
    expect(barPlacement(rect(0, 200, 900, 1200)).side).toBe('above');
  });

  it('is below one at the top of the page, and within one that fills it', () => {
    expect(barPlacement(rect(100, 10, 300, 48)).side).toBe('below');
    expect(barPlacement(rect(0, 0, 900, 1200)).side).toBe('inside');
  });

  it('starts further left for a small one near the right edge, so its actions stay on the canvas', () => {
    expect(barPlacement(rect(800, 200, 73, 36)).shift).toBe(240);
    // A canvas narrower than the bar: from its left edge, no further.
    expect(barPlacement({ ...rect(200, 200, 73, 36), innerWidth: 320 }).shift).toBe(200);
  });

  it('is measured on the screen: a canvas scaled down needs more of the page for it', () => {
    expect(barPlacement(rect(100, 40, 300, 48)).side).toBe('above');
    expect(barPlacement({ ...rect(100, 40, 300, 48), scale: 0.5 }).side).toBe('below');
  });
});
