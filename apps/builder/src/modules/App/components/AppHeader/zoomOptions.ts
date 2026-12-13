/** The page's canvas's zooms: 50% to 300%, by 10. */
export const CANVAS_ZOOMS: readonly number[] = [...Array(26).keys()].map(i => Number((0.5 + i * 0.1).toFixed(1)));

/** What the zoom list's value is for "show everything". */
export const FIT_VALUE = 'fit';

export type ZoomOption = { label: string; value: string };

const valueOf = (zoom: number): string => zoom.toFixed(2);

/** A zoom as the list says it. */
export const zoomLabel = (zoom: number): string => `${String(Math.round(zoom * 100))}%`;

/**
 * The list of zooms, and the zoom now among them in its place when it is none of them — a view zoomed by the wheel or
 * a pinch is at any zoom, and the list says which.
 */
export const zoomOptionsOf = (levels: readonly number[], zoom: number): { options: ZoomOption[]; value: string } => {
  const value = valueOf(zoom);
  const all = levels.some(level => valueOf(level) === value) ? levels : [...levels, zoom].sort((a, b) => a - b);

  return { options: all.map(level => ({ label: zoomLabel(level), value: valueOf(level) })), value };
};
