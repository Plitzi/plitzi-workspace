/** The page's canvas's zooms: from under what a small window fits a page at, in steps one tells apart. */
export const CANVAS_ZOOMS: readonly number[] = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3];

/** What the zoom list's value is for the canvas fitted to its room, and for a view that shows everything. */
export const FIT_VALUE = 'fit';

export type ZoomOption = { label: string; value: string };

const valueOf = (zoom: number): string => zoom.toFixed(2);

/** A zoom as the list says it. */
export const zoomLabel = (zoom: number): string => `${String(Math.round(zoom * 100))}%`;

/** The canvas fitted to its room, and the size that came to. */
export const fitLabel = (scale?: number): string => (scale === undefined ? 'Fit' : `Fit · ${zoomLabel(scale)}`);

/**
 * The list of zooms, and the zoom now among them in its place when it is none of them — a view zoomed by the wheel or
 * a pinch is at any zoom, and the list says which. With no zoom, it is fitted.
 */
export const zoomOptionsOf = (levels: readonly number[], zoom?: number): { options: ZoomOption[]; value: string } => {
  const value = zoom === undefined ? FIT_VALUE : valueOf(zoom);
  const all =
    zoom === undefined || levels.some(level => valueOf(level) === value)
      ? levels
      : [...levels, zoom].sort((a, b) => a - b);

  return { options: all.map(level => ({ label: zoomLabel(level), value: valueOf(level) })), value };
};
