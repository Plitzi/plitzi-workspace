import type { SketchBox } from '@plitzi/sdk-shared/sketch';

/** The page's canvas document: the frame the builder draws it in, inside `host`. */
export const frameDocumentOf = (host: HTMLElement | null): Document | undefined =>
  host?.querySelector('iframe')?.contentDocument ?? undefined;

const elementOf = (doc: Document, id: string): HTMLElement | null =>
  doc.querySelector<HTMLElement>(`[data-plitzi-el="${CSS.escape(id)}"]`);

/** An element's look as its frame computes it, written on its copy — and so on down what it holds. */
const copyLook = (from: Element, to: Element): void => {
  const view = from.ownerDocument.defaultView;
  if (view && to instanceof HTMLElement) {
    const computed = view.getComputedStyle(from);
    for (let index = 0; index < computed.length; index += 1) {
      const property = computed[index];
      to.style.setProperty(property, computed.getPropertyValue(property));
    }
  }

  const inner = [...to.children];
  [...from.children].forEach((child, index) => {
    if (index < inner.length) {
      copyLook(child, inner[index]);
    }
  });
};

/** What a drag draws while it moves: each moved element's copy, wherever it goes. */
export type DragGhost = {
  move: (boxes: Record<string, SketchBox>) => void;
  /**
   * Each copy painted as a page drawn the other way would paint it — CSS declarations by node, the space's tokens
   * read off its frame — or, with nothing, as its own page paints it again.
   */
  restyle: (paints: Readonly<Record<string, readonly string[]>> | undefined) => void;
  remove: () => void;
};

/** What a copy's inner elements take from the copy itself once it is painted anew: never their own frame's. */
const INHERITED = [
  'color',
  // Its frame's colour, copied as it was computed: it paints the words over `color`, so a new colour never showed.
  '-webkit-text-fill-color',
  'font-family',
  'background-color',
  'background-image',
  'border-color'
];

/** A declaration's value with the space's tokens read off an element of its frame, where they are defined. */
const resolved = (value: string, from: Element): string => {
  const view = from.ownerDocument.defaultView;

  return view
    ? value.replace(/var\(--([\w-]+)\)/g, (_, name: string) =>
        view.getComputedStyle(from).getPropertyValue(`--${name}`).trim()
      )
    : value;
};

/**
 * Copies of the elements a drag moves, drawn over the page in its own coordinates, outside its frame — which cuts
 * what leaves the page, and draws what it holds in its own order, so what is dragged passed under what was drawn
 * after it and was lost. Each copy looks as its element does (its frame's computed look); the elements themselves
 * are hidden until the drag ends, and shown again by `remove`.
 */
export const dragGhost = (doc: Document, host: HTMLElement, ids: readonly string[]): DragGhost => {
  const layer = host.ownerDocument.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText =
    'position:absolute;left:0;top:0;width:0;height:0;overflow:visible;pointer-events:none;z-index:30';
  const copies = new Map<string, HTMLElement>();
  const sources = new Map<string, HTMLElement>();
  // Each copy's own look, and its inner elements', to paint it as its page does again.
  const looks = new Map<HTMLElement, string>();
  const boxes = new Map<string, SketchBox>();
  const hidden: HTMLElement[] = [];
  for (const id of ids) {
    const element = elementOf(doc, id);
    if (!element) {
      continue;
    }

    // Made in this document, not the frame's: an element of another window is no `HTMLElement` of this one.
    const copy = host.ownerDocument.importNode(element, true);
    if (!(copy instanceof HTMLElement)) {
      continue;
    }

    copyLook(element, copy);
    copy.removeAttribute('data-plitzi-el');
    copy.style.setProperty('position', 'absolute');
    copy.style.setProperty('margin', '0');
    copy.style.setProperty('pointer-events', 'none');
    copies.set(id, copy);
    sources.set(id, element);
    for (const each of [copy, ...copy.querySelectorAll('*')]) {
      if (each instanceof HTMLElement) {
        looks.set(each, each.style.cssText);
      }
    }

    layer.append(copy);
    element.style.setProperty('visibility', 'hidden', 'important');
    hidden.push(element);
  }

  host.append(layer);

  const place = (copy: HTMLElement, box: SketchBox) => {
    copy.style.setProperty('left', `${String(box.x)}px`);
    copy.style.setProperty('top', `${String(box.y)}px`);
    copy.style.setProperty('width', `${String(box.width)}px`);
    copy.style.setProperty('height', `${String(box.height)}px`);
  };

  return {
    move: moved => {
      for (const [id, box] of Object.entries(moved)) {
        boxes.set(id, box);
        const copy = copies.get(id);
        if (copy) {
          place(copy, box);
        }
      }
    },
    restyle: paints => {
      for (const [id, copy] of copies) {
        for (const [each, look] of looks) {
          if (each === copy || copy.contains(each)) {
            each.style.cssText = look;
          }
        }

        const box = boxes.get(id);
        if (box) {
          place(copy, box);
        }

        const paint = paints?.[id];
        const source = sources.get(id);
        if (!paint || !source) {
          continue;
        }

        for (const inner of copy.querySelectorAll('*')) {
          if (inner instanceof HTMLElement) {
            INHERITED.forEach(property => inner.style.removeProperty(property));
          }
        }

        copy.style.setProperty('-webkit-text-fill-color', 'currentcolor', 'important');
        for (const declaration of paint) {
          const at = declaration.indexOf(':');
          if (at > 0) {
            copy.style.setProperty(declaration.slice(0, at), resolved(declaration.slice(at + 1), source), 'important');
          }
        }
      }
    },
    remove: () => {
      layer.remove();
      for (const element of hidden) {
        element.style.removeProperty('visibility');
      }
    }
  };
};

/** What words look like as their frame draws them: what an editor over them copies, to write them where they are. */
const WORDS_LOOK = [
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'line-height',
  'letter-spacing',
  'text-transform',
  'text-align',
  'color',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left'
] as const;

/**
 * The look of an element's words as its frame computes it, and its element hidden while they are written over it —
 * `show` hands it back.
 */
export const wordsOf = (
  doc: Document,
  id: string
): { look: Partial<Record<(typeof WORDS_LOOK)[number], string>>; show: () => void } | undefined => {
  const element = elementOf(doc, id);
  const view = doc.defaultView;
  if (!element || !view) {
    return undefined;
  }

  const computed = view.getComputedStyle(element);
  const look = Object.fromEntries(WORDS_LOOK.map(property => [property, computed.getPropertyValue(property)]));
  element.style.setProperty('visibility', 'hidden', 'important');

  return { look, show: () => element.style.removeProperty('visibility') };
};
