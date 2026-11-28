/**
 * Colours as the page draws them: any CSS colour resolved to RGBA, laid over what is behind it, and the contrast
 * between two of them (WCAG 2).
 */

import { contrastRatio, over, parseColor, toHex as hexOf } from '@plitzi/sdk-shared/color';

import type { Rgba } from '@plitzi/sdk-shared/color';

export type { Rgba };
export { contrastRatio, over };

let painter: CanvasRenderingContext2D | null | undefined;

const canvasContext = (): CanvasRenderingContext2D | null => {
  if (painter === undefined) {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1;
      canvas.height = 1;
      painter = canvas.getContext('2d', { willReadFrequently: true });
    } catch {
      painter = null;
    }
  }

  return painter;
};

/**
 * Any colour the browser accepts — `oklch()`, `color-mix()`, a keyword — as RGBA, by painting one pixel with it: a
 * computed colour is not always `rgb()` any more.
 */
export const toRgba = (css: string): Rgba | undefined => {
  const context = canvasContext();
  if (!context) {
    return parseColor(css);
  }

  context.clearRect(0, 0, 1, 1);
  context.fillStyle = '#000';
  context.fillStyle = css;
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data;

  return [red, green, blue, alpha / 255];
};

/** `#rrggbb`, and its opacity when it has one — how the panel names a colour. */
export const toHex = (rgba: Rgba): string =>
  rgba[3] < 1 ? `${hexOf(rgba)} · ${String(Math.round(rgba[3] * 100))}%` : hexOf(rgba);

export interface ColourReader {
  /** A CSS colour as RGBA — each value painted once. */
  colour: (css: string) => Rgba | undefined;
  /**
   * The colour behind an element: its own background over what is behind its parent, down to the first opaque one or
   * the canvas. Undefined where an image or a gradient is in the way — that backdrop is pixels this cannot read.
   */
  backdrop: (element: Element) => Rgba | undefined;
}

/**
 * Colours read for one look at a page. Each colour is painted once and each element's backdrop is worked out once, on
 * its parent's: a check over every line of text would otherwise read the same ancestors thousands of times.
 */
export const colourReader = (): ColourReader => {
  const colours = new Map<string, Rgba | undefined>();
  const backdrops = new Map<Element, Rgba | undefined>();
  const colour = (css: string): Rgba | undefined => {
    if (!colours.has(css)) {
      colours.set(css, toRgba(css));
    }

    return colours.get(css);
  };
  const canvasOf = (element: Element): Rgba => {
    const root = element.ownerDocument.documentElement;
    const dark = element.ownerDocument.defaultView?.getComputedStyle(root).colorScheme.includes('dark') ?? false;

    return dark ? [18, 18, 18, 1] : [255, 255, 255, 1];
  };
  const backdrop = (element: Element): Rgba | undefined => {
    if (backdrops.has(element)) {
      return backdrops.get(element);
    }

    const style = element.ownerDocument.defaultView?.getComputedStyle(element);
    let found: Rgba | undefined;
    if (style && (!style.backgroundImage || style.backgroundImage === 'none')) {
      const layer = colour(style.backgroundColor);
      const parent = element.parentElement;
      const below = parent ? backdrop(parent) : canvasOf(element);
      if (layer && layer[3] >= 1) {
        found = layer;
      } else if (below) {
        found = layer && layer[3] > 0 ? over(layer, below) : below;
      }
    }

    backdrops.set(element, found);

    return found;
  };

  return { colour, backdrop };
};

/** One element's backdrop, read on its own. */
export const backdropOf = (element: Element): Rgba | undefined => colourReader().backdrop(element);

/** Text the size WCAG calls large: 24 px, or 18.66 px in bold — it may get by on 3:1 instead of 4.5:1. */
export const isLargeText = (fontSize: number, fontWeight: number): boolean =>
  fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
