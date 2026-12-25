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

/** The canvas as CSS sizes it: the page's width and its scale, and how wide that is on the screen. */
export type CanvasSize = { width: string; scale: string; drawn: string };

/**
 * `canvasViewOf` said in CSS, the room being the container it is drawn in (`100cqw`): the canvas is resized with its
 * room, in the same layout. Resized from what observes the room, it was a layout late, and every observer inside the
 * canvas — the pins', the page's own elements' — missed that one: a `ResizeObserver loop` error on each panel opened.
 */
export const canvasSizeOf = (displayMode: DisplayMode, zoom: CanvasZoom): CanvasSize => {
  const least = `${String(CANVAS_WIDTHS[displayMode])}px`;
  const desktop = displayMode === 'desktop';
  if (zoom === 'fit') {
    return {
      width: desktop ? `max(${least}, 100cqw)` : least,
      // One length over another, as a number: `tan(atan2())` is how CSS divides them in every browser.
      scale: `min(1, tan(atan2(100cqw, ${least})))`,
      drawn: desktop ? '100cqw' : `min(${least}, 100cqw)`
    };
  }

  const width = desktop ? `max(${least}, 100cqw / ${String(zoom)})` : least;

  return { width, scale: String(zoom), drawn: `calc(${width} * ${String(zoom)})` };
};

/** The zoom others are told: one fitted to a window is that window's alone, and is said as the page's own size. */
export const sharedZoom = (zoom: CanvasZoom): number => (zoom === 'fit' ? 1 : zoom);

/** How much a canvas's frame is scaled on the screen: read off the frame, by what is placed over it from outside. */
export const frameScaleOf = (frame: HTMLElement | null | undefined): number => {
  const drawn = frame?.getBoundingClientRect().width ?? 0;

  return frame && drawn > 0 && frame.offsetWidth > 0 ? drawn / frame.offsetWidth : 1;
};
