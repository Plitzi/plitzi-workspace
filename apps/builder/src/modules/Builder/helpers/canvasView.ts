import { DISPLAY_MODE_MIN_WIDTH } from '@plitzi/sdk-shared/style';

import type { DisplayMode } from '@plitzi/sdk-shared';

/** How large the canvas is drawn: as large as its room holds, or at a size of its own. */
export type CanvasZoom = 'fit' | number;

/** The canvas as it is drawn: how wide its page is laid out, in CSS pixels, and how much of that a pixel shows. */
export type CanvasView = { width: number; scale: number };

/**
 * The width a page is laid out at on each device — a desktop's the least of them, with more room it is wider. A
 * tablet's is the first past where a phone's rules end (`DISPLAY_MODE_MIN_WIDTH`, inclusive): one pixel less and the
 * tablet canvas drew the phone's layout.
 */
export const CANVAS_WIDTHS: Readonly<Record<DisplayMode, number>> = {
  desktop: Math.max(1280, DISPLAY_MODE_MIN_WIDTH.desktop + 1),
  tablet: DISPLAY_MODE_MIN_WIDTH.tablet + 1,
  mobile: 393
};

/**
 * The page's width and scale in `room` pixels. The page never answers to the room the panels leave: laid out at that,
 * "Desktop" showed — and let one style — the tablet's layout, or the phone's.
 */
export const canvasViewOf = (room: number, displayMode: DisplayMode, zoom: CanvasZoom): CanvasView => {
  const least = CANVAS_WIDTHS[displayMode];
  const widthAt = (scale: number): number =>
    displayMode === 'desktop' ? Math.max(least, Math.round(room / scale)) : least;
  if (zoom !== 'fit') {
    return { width: widthAt(zoom), scale: zoom };
  }

  return { width: widthAt(1), scale: Math.min(1, room / least) };
};

/** The zoom others are told: one fitted to a window is that window's alone, and is said as the page's own size. */
export const sharedZoom = (zoom: CanvasZoom): number => (zoom === 'fit' ? 1 : zoom);

/** How much a canvas's frame is scaled on the screen: read off the frame, by what is placed over it from outside. */
export const frameScaleOf = (frame: HTMLElement | null | undefined): number => {
  const drawn = frame?.getBoundingClientRect().width ?? 0;

  return frame && drawn > 0 && frame.offsetWidth > 0 ? drawn / frame.offsetWidth : 1;
};
