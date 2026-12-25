import { describe, expect, it } from 'vitest';

import { displayModeAt } from '@plitzi/sdk-shared/style';

import { CANVAS_WIDTHS, canvasSizeOf, canvasViewOf, frameScaleOf } from './canvasView';

import type { DisplayMode } from '@plitzi/sdk-shared';

const MODES: DisplayMode[] = ['desktop', 'tablet', 'mobile'];

describe('how the canvas is drawn in the room the panels leave', () => {
  // The one thing it is for: with both sidebars open at 1440 px the canvas had 693 px, and "Desktop" was the phone's.
  it('is laid out at a width its device has the rules of, whatever the room and the zoom', () => {
    for (const mode of MODES) {
      expect(displayModeAt(CANVAS_WIDTHS[mode])).toBe(mode);
      for (const zoom of ['fit', 0.5, 1, 3] as const) {
        expect(displayModeAt(canvasViewOf(693, mode, zoom).width)).toBe(mode);
      }
    }
  });

  it('fits: scaled down to the room, never up, and as wide as the room when that is wider than a desktop', () => {
    expect(canvasViewOf(640, 'desktop', 'fit')).toEqual({ width: 1280, scale: 0.5 });
    expect(canvasViewOf(1408, 'desktop', 'fit')).toEqual({ width: 1408, scale: 1 });
    expect(canvasViewOf(693, 'mobile', 'fit')).toEqual({ width: 393, scale: 1 });
  });

  it('keeps a zoom chosen at its real size, wider than the room if need be: it scrolls', () => {
    expect(canvasViewOf(693, 'desktop', 1)).toEqual({ width: 1280, scale: 1 });
    // Zoomed out with room to spare, more of a wide page is seen.
    expect(canvasViewOf(1408, 'desktop', 0.5)).toEqual({ width: 2816, scale: 0.5 });
    expect(canvasViewOf(693, 'tablet', 1.5)).toEqual({ width: 769, scale: 1.5 });
  });

  it('is sized by CSS off its room alone, so it never waits for anything to measure it', () => {
    expect(canvasSizeOf('desktop', 'fit')).toEqual({
      width: 'max(1280px, 100cqw)',
      scale: 'min(1, tan(atan2(100cqw, 1280px)))',
      drawn: '100cqw'
    });
    expect(canvasSizeOf('mobile', 'fit').drawn).toBe('min(393px, 100cqw)');
    expect(canvasSizeOf('desktop', 0.5)).toEqual({
      width: 'max(1280px, 100cqw / 0.5)',
      scale: '0.5',
      drawn: 'calc(max(1280px, 100cqw / 0.5) * 0.5)'
    });
  });

  it('is read off the frame by what is drawn over it, a frame not laid out yet being at its own size', () => {
    const frame = document.createElement('div');
    expect(frameScaleOf(frame)).toBe(1);

    Object.defineProperty(frame, 'offsetWidth', { value: 1280 });
    frame.getBoundingClientRect = () => new DOMRect(0, 0, 640, 400);
    expect(frameScaleOf(frame)).toBe(0.5);
  });
});
