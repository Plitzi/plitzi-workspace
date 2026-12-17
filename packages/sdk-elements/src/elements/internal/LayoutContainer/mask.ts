/** Set on a shell once its mask is measured: the builder's stylesheet draws the mask from then on, never before. */
export const MASK_ATTRIBUTE = 'data-plitzi-mask';

/**
 * Where the page's hole is in the mask's frame, as the builder's stylesheet reads it: the mask is four bands of shade
 * around it — above, below, left and right. Not a `clip-path` with a hole: its mask kept the size the shell was first
 * drawn at, and what the page added below it stayed dimmed, whatever the clip said.
 */
export type MaskHole = { top: string; bottom: string; left: string; right: string };

export const MASK_SIDES: readonly (keyof MaskHole)[] = ['top', 'bottom', 'left', 'right'];

export const MASK_PROPERTIES: Readonly<Record<keyof MaskHole, string>> = {
  top: '--plitzi-mask-top',
  bottom: '--plitzi-mask-bottom',
  left: '--plitzi-mask-left',
  right: '--plitzi-mask-right'
};

/**
 * The page's hole in the mask's frame. Both rects are the viewport's: a layout nested inside another sits away from the
 * origin, and the canvas zoom scales both — measured against the frame and unscaled, the hole lands on the body wherever
 * the layout is. It runs to the frame's edge on every side the shell draws nothing on: that room is the page's.
 */
export const maskHoleOf = (frame: HTMLElement, page: DOMRect, drawn: ChromeSides): MaskHole => {
  const frameRect = frame.getBoundingClientRect();
  const scale = frame.offsetWidth > 0 ? frameRect.width / frame.offsetWidth : 1;
  const y = (page.top - frameRect.top) / scale - frame.clientTop;
  const x = (page.left - frameRect.left) / scale - frame.clientLeft;

  return {
    top: drawn.above ? `${String(y)}px` : '0px',
    bottom: drawn.below ? `${String(y + page.height / scale)}px` : '100%',
    left: drawn.left ? `${String(x)}px` : '0px',
    right: drawn.right ? `${String(x + page.width / scale)}px` : '100%'
  };
};

const drawsNoBox = (element: Element): boolean => getComputedStyle(element).display === 'contents';

/**
 * The box an element draws on screen: its own — or, for one with `display: contents`, which draws none, the box around
 * what it holds. A shell or a slot that only marks where something goes is written that way, and measured as itself it
 * is a rect of zeros: the hole closes and the whole page is dimmed.
 */
export const boxOf = (element: Element): DOMRect | undefined => {
  if (!drawsNoBox(element)) {
    return element.getBoundingClientRect();
  }

  const boxes = [...element.children]
    .map(boxOf)
    .filter((box): box is DOMRect => box !== undefined && (box.width > 0 || box.height > 0));
  if (boxes.length === 0) {
    return undefined;
  }

  const left = Math.min(...boxes.map(box => box.left));
  const top = Math.min(...boxes.map(box => box.top));

  return new DOMRect(
    left,
    top,
    Math.max(...boxes.map(box => box.right)) - left,
    Math.max(...boxes.map(box => box.bottom)) - top
  );
};

/**
 * The box the mask is drawn in. The mask is the layout's `::before`, placed over its containing block: the layout's own
 * box — or, when the layout draws none, the nearest ancestor that positions what it holds.
 */
export const maskFrameOf = (layout: HTMLElement): HTMLElement => {
  if (!drawsNoBox(layout)) {
    return layout;
  }

  for (let node = layout.parentElement; node; node = node.parentElement) {
    if (getComputedStyle(node).position !== 'static') {
      return node;
    }
  }

  return layout.ownerDocument.documentElement;
};

/** Which sides of its page a shell draws something on — a header above, a footer below, a sidebar beside. */
export type ChromeSides = { above: boolean; below: boolean; left: boolean; right: boolean };

/**
 * Where the shell draws something around its page — or only leaves room the page's own background fills: the empty end
 * of a shell as tall as the screen, the gutters beside a centred page. Masked, that room read as a grey slab around
 * every page; only what the shell draws is chrome.
 */
export const chromeSides = (layout: HTMLElement, body: Element, page: DOMRect): ChromeSides => {
  const sides: ChromeSides = { above: false, below: false, left: false, right: false };
  for (const node of layout.querySelectorAll('[data-plitzi-el]')) {
    if (node.contains(body) || body.contains(node)) {
      continue;
    }

    const box = node.getBoundingClientRect();
    if (box.width <= 0 || box.height <= 0) {
      continue;
    }

    // Beside the page is what shares its height; above and below, whatever is past its edge.
    const level = box.top < page.bottom - 1 && box.bottom > page.top + 1;
    sides.above ||= box.top < page.top - 1 && !level;
    sides.below ||= box.bottom > page.bottom + 1 && !level;
    sides.left ||= level && box.left < page.left - 1;
    sides.right ||= level && box.right > page.right + 1;
  }

  return sides;
};
