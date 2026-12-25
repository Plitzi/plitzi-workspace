import { boundsOf } from '@plitzi/sdk-shared/sketch';

import type { SketchArea } from '@plitzi/sdk-shared/sketch';

/** Where the surface looks: its origin on screen, and how large a page pixel is drawn. */
export type Viewport = { x: number; y: number; zoom: number };

export const MIN_ZOOM = 0.05;
export const MAX_ZOOM = 4;

/** The zooms the header offers for a sketch. */
export const SKETCH_ZOOMS: readonly number[] = [0.1, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4];

const clampZoom = (zoom: number): number => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));

/** How much one wheel event's delta zooms, per pixel: a trackpad's pinch, or ⌘ with the wheel. */
const ZOOM_PER_PIXEL = 0.01;

/** The most one event zooms by, in pixels of delta: a mouse's notch (100px and more) is a step, never a leap. */
const ZOOM_STEP_MOST = 10;

/** A wheel's line, in pixels (Firefox with a mouse counts lines). */
const WHEEL_LINE = 16;

/**
 * How much one wheel event zooms the view: a pinch's small deltas follow the fingers closely, a mouse's notch is a
 * step of about a tenth — each held to `ZOOM_STEP_MOST`, so neither leaps.
 */
export const wheelZoomFactor = (deltaY: number, deltaMode = 0): number => {
  const delta = deltaY * (deltaMode === 1 ? WHEEL_LINE : 1);
  const held = Math.max(-ZOOM_STEP_MOST, Math.min(ZOOM_STEP_MOST, delta));

  return Math.exp(-held * ZOOM_PER_PIXEL);
};

/** The viewport zoomed by `factor` around a point on screen (relative to the surface), which stays where it is. */
export const zoomAround = (viewport: Viewport, factor: number, origin: { x: number; y: number }): Viewport => {
  const zoom = clampZoom(viewport.zoom * factor);
  const ratio = zoom / viewport.zoom;

  return { zoom, x: origin.x - (origin.x - viewport.x) * ratio, y: origin.y - (origin.y - viewport.y) * ratio };
};

/**
 * What stands over the surface's edges, and the air a page keeps from it: the toolbar with the page's own title bar under
 * it, the rail of tools and the tray. Fitted to the bare surface, a sketch opened with its first words under them.
 */
const FIT_EDGES = { top: 100, right: 32, bottom: 76, left: 76 };

/** The viewport that shows `content` whole, centred in what a surface of `size` leaves in sight. */
export const fitViewport = (content: SketchArea, size: { width: number; height: number }): Viewport => {
  const width = size.width - FIT_EDGES.left - FIT_EDGES.right;
  const height = size.height - FIT_EDGES.top - FIT_EDGES.bottom;
  const zoom = clampZoom(Math.min(width / Math.max(content.width, 1), height / Math.max(content.height, 1), 1));

  return {
    zoom,
    x: FIT_EDGES.left + (width - content.width * zoom) / 2 - content.x * zoom,
    y: FIT_EDGES.top + (height - content.height * zoom) / 2 - content.y * zoom
  };
};

/** What "fit" shows of a sketch: the rectangle around all of it, or its middle while it holds nothing. */
export const contentBounds = (boxes: readonly SketchArea[]): SketchArea =>
  boundsOf(boxes) ?? { x: 0, y: 0, width: 1, height: 1 };

/** The dots' spacing at a zoom of 1, as the page's canvas draws them. */
const DOT_SPACING = 16;

/**
 * Where the ground's dots are for a view: moved with it and spaced by its zoom, doubled while they would crowd closer
 * than half their spacing — the ground reads as a surface that moves, at any zoom.
 */
export const groundOf = (viewport: Viewport): { backgroundPosition: string; backgroundSize: string } => {
  let size = DOT_SPACING * viewport.zoom;
  while (size < DOT_SPACING / 2) {
    size *= 2;
  }

  return {
    backgroundPosition: `${String(viewport.x % size)}px ${String(viewport.y % size)}px`,
    backgroundSize: `${String(size)}px ${String(size)}px`
  };
};
