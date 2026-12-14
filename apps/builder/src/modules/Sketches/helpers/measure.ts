import { sketchPaintOf } from '@plitzi/sdk-authoring';
import { descendants } from '@plitzi/sdk-schema';

import type { SpaceMeasure } from '@plitzi/sdk-authoring';
import type { Element } from '@plitzi/sdk-shared';
import type { SketchAlign, SketchArrangement, SketchLook } from '@plitzi/sdk-shared/sketch';

const TRANSPARENT = /^(transparent|rgba\(0, 0, 0, 0\))$/;

const pixels = (value: string): number => Math.round(Number.parseFloat(value) || 0);

const alignOf = (value: string): SketchAlign =>
  value.endsWith('start') ? 'start' : value === 'center' ? 'center' : value.endsWith('end') ? 'end' : 'stretch';

/** How a container stacks what it holds, read off its render: a flex or grid stack, or free. */
export const arrangementOf = (style: CSSStyleDeclaration): SketchArrangement => {
  const padding = pixels(style.paddingTop);
  if (style.display.endsWith('grid')) {
    const columns = style.gridTemplateColumns.split(' ').filter(track => track !== '').length;

    return {
      mode: 'grid',
      columns: Math.max(1, columns),
      gap: pixels(style.columnGap),
      padding,
      align: alignOf(style.alignItems)
    };
  }

  if (style.display.endsWith('flex')) {
    const across = style.flexDirection.startsWith('row');

    return {
      mode: across ? 'row' : 'column',
      gap: pixels(across ? style.columnGap : style.rowGap),
      padding,
      align: alignOf(style.alignItems)
    };
  }

  return { mode: 'free' };
};

/** How an element looks, read off its render: colours by the space's token of the same value. */
export const lookOf = (
  style: CSSStyleDeclaration,
  colors: Readonly<Record<string, string>>,
  words: boolean
): SketchLook => {
  const look: SketchLook = {};
  if (!TRANSPARENT.test(style.backgroundColor)) {
    look.fill = sketchPaintOf(style.backgroundColor, colors);
  }

  if (words) {
    look.color = sketchPaintOf(style.color, colors);
    look.fontSize = pixels(style.fontSize);
    look.fontWeight = Number(style.fontWeight) || 400;
    look.textAlign =
      style.textAlign === 'center'
        ? 'center'
        : style.textAlign === 'right' || style.textAlign === 'end'
          ? 'end'
          : 'start';
  }

  const radius = pixels(style.borderTopLeftRadius);
  if (radius > 0) {
    look.radius = radius;
  }

  const opacity = Number(style.opacity);
  if (opacity < 1) {
    look.opacity = opacity;
  }

  return look;
};

const WORDS = new Set(['heading', 'text', 'paragraph', 'button', 'link']);

/**
 * What the canvas drew of an element and all it holds — each box from the top-left of the element, its look and how
 * it stacks — read off the builder's canvas, where every element is marked with its id and its tree's root.
 */
export const measureInCanvas = (
  canvas: Document,
  flat: Readonly<Record<string, Element>>,
  elementId: string,
  rootId: string,
  colors: Readonly<Record<string, string>>,
  /** How each element is found on the canvas: by its id and its tree's root unless said. */
  find?: (id: string) => HTMLElement | null
): Record<string, SpaceMeasure> => {
  const nodeOf =
    find ??
    ((id: string): HTMLElement | null =>
      canvas.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"][data-root-id="${CSS.escape(rootId)}"]`));
  const top = nodeOf(elementId);
  const window = canvas.defaultView;
  if (!top || !window) {
    return {};
  }

  const origin = top.getBoundingClientRect();
  // The canvas may be zoomed inside its frame: its layout width against what is drawn undoes it.
  const scale = top.offsetWidth > 0 ? origin.width / top.offsetWidth : 1;
  const measured: Record<string, SpaceMeasure> = {};
  for (const id of [elementId, ...descendants(flat, elementId)]) {
    const node = id === elementId ? top : nodeOf(id);
    if (!node || !Object.hasOwn(flat, id)) {
      continue;
    }

    const rect = node.getBoundingClientRect();
    const style = window.getComputedStyle(node);
    const element = flat[id];
    measured[id] = {
      box: {
        x: (rect.left - origin.left) / scale,
        y: (rect.top - origin.top) / scale,
        width: rect.width / scale,
        height: rect.height / scale
      },
      look: lookOf(style, colors, WORDS.has(element.definition.type)),
      // The words as drawn: what the sketch shows where the element's own are bound to data.
      ...(WORDS.has(element.definition.type) ? { text: node.innerText } : {}),
      ...((element.definition.items?.length ?? 0) > 0 ? { arrangement: arrangementOf(style) } : {})
    };
  }

  return measured;
};

/** Where a part sits on its page as the canvas drew it, and the page's width: what is drawn around it on the sketch. */
export const placeOnPage = (
  canvas: Document,
  elementId: string,
  pageId: string
): { x: number; y: number; pageWidth: number; pageHeight: number } | undefined => {
  const nodeOf = (id: string): HTMLElement | null =>
    canvas.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"][data-root-id="${CSS.escape(pageId)}"]`);
  const page = nodeOf(pageId);
  const part = nodeOf(elementId);
  if (!page || !part) {
    return undefined;
  }

  const pageRect = page.getBoundingClientRect();
  const partRect = part.getBoundingClientRect();
  const scale = page.offsetWidth > 0 ? pageRect.width / page.offsetWidth : 1;

  return {
    x: Math.round((partRect.left - pageRect.left) / scale),
    y: Math.round((partRect.top - pageRect.top) / scale),
    pageWidth: Math.max(1, Math.round(page.offsetWidth)),
    pageHeight: Math.max(1, Math.round(page.offsetHeight))
  };
};

/**
 * How a component's elements are found on the canvas: open on its own, each by its id and the component's root; else
 * inside the first instance of it drawn, where each carries only its id (`data-plitzi-el`). Nothing when it is drawn
 * nowhere.
 */
export const componentNodes = (canvas: Document, rootId: string): ((id: string) => HTMLElement | null) | undefined => {
  const root = CSS.escape(rootId);
  if (canvas.querySelector(`[data-id="${root}"][data-root-id="${root}"]`)) {
    return id => canvas.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"][data-root-id="${root}"]`);
  }

  const instance = canvas.querySelector<HTMLElement>(`[data-plitzi-el="${root}"][data-plitzi-instance]`);

  return instance
    ? id => (id === rootId ? instance : instance.querySelector<HTMLElement>(`[data-plitzi-el="${CSS.escape(id)}"]`))
    : undefined;
};
