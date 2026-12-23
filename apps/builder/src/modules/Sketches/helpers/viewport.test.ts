import { describe, expect, it } from 'vitest';

import { fitViewport, wheelZoomFactor, zoomAround } from './viewport';

describe('wheelZoomFactor', () => {
  it('follows a pinch closely: small deltas zoom a little, in and out alike', () => {
    expect(wheelZoomFactor(-2)).toBeCloseTo(Math.exp(0.02));
    expect(wheelZoomFactor(2) * wheelZoomFactor(-2)).toBeCloseTo(1);
  });

  it("holds a mouse's notch to a step, never a leap", () => {
    expect(wheelZoomFactor(-120)).toBeCloseTo(wheelZoomFactor(-10));
    expect(wheelZoomFactor(-120)).toBeLessThan(1.11);
    expect(wheelZoomFactor(3, 1)).toBeCloseTo(wheelZoomFactor(48));
  });
});

describe('zoomAround', () => {
  it('keeps the point under the pointer where it is', () => {
    const before = { x: 100, y: 50, zoom: 0.5 };
    const origin = { x: 400, y: 300 };
    const after = zoomAround(before, 1.5, origin);
    const under = (viewport: typeof before) => ({
      x: (origin.x - viewport.x) / viewport.zoom,
      y: (origin.y - viewport.y) / viewport.zoom
    });

    expect(under(after).x).toBeCloseTo(under(before).x);
    expect(under(after).y).toBeCloseTo(under(before).y);
  });
});

describe('fitViewport', () => {
  // Centred on the bare surface, a page of its size opened with its first words under the toolbar and the rail.
  it('shows the whole page clear of the toolbar, the rail of tools and the tray', () => {
    const page = { x: 200, y: 100, width: 1440, height: 1200 };
    const { x, y, zoom } = fitViewport(page, { width: 988, height: 852 });

    expect(page.x * zoom + x).toBeGreaterThanOrEqual(64);
    expect(page.y * zoom + y).toBeGreaterThanOrEqual(90);
    expect((page.x + page.width) * zoom + x).toBeLessThanOrEqual(988 - 24);
    expect((page.y + page.height) * zoom + y).toBeLessThanOrEqual(852 - 64);
  });
});
