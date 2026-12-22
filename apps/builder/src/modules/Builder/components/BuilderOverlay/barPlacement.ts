import type { OverlayRect } from './BuilderOverlayHelper';

/** The bar's height with the gap that keeps it off the outline, and the widest it grows, in screen pixels. */
const BAR_HEIGHT = 30;
export const BAR_MAX_WIDTH = 340;

export type BarPlacement = {
  /** Which side of the element it is on: outside it wherever there is room, so it never covers what is selected. */
  side: 'above' | 'below' | 'inside';
  /** How far left of the element's edge it starts, so its end stays on the canvas. Never past the canvas' own edge. */
  shift: number;
};

/**
 * Where the selection's bar — its name, its size and its actions — goes: above the element; below it when it is at the
 * top of the page; within it only when it fills the page and there is no outside. One place, one side: the marks were
 * on its four corners, over the words being edited and the line after them.
 */
export const barPlacement = ({ x, y, width, height, innerWidth, innerHeight, scale }: OverlayRect): BarPlacement => {
  const needed = BAR_HEIGHT / scale;
  const side = y >= needed ? 'above' : y + height + needed <= innerHeight ? 'below' : 'inside';
  // As wide as it may be, or the element when that is wider: the bar starts at the element's edge either way.
  const barWidth = Math.min(BAR_MAX_WIDTH / scale, innerWidth);
  const over = width >= barWidth ? 0 : x + barWidth - innerWidth;

  return { side, shift: Math.max(0, Math.min(over, x)) };
};
