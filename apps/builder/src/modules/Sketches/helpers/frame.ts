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
export type DragGhost = { move: (boxes: Record<string, SketchBox>) => void; remove: () => void };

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
    layer.append(copy);
    element.style.setProperty('visibility', 'hidden', 'important');
    hidden.push(element);
  }

  host.append(layer);

  return {
    move: boxes => {
      for (const [id, box] of Object.entries(boxes)) {
        const copy = copies.get(id);
        if (copy) {
          copy.style.setProperty('left', `${String(box.x)}px`);
          copy.style.setProperty('top', `${String(box.y)}px`);
          copy.style.setProperty('width', `${String(box.width)}px`);
          copy.style.setProperty('height', `${String(box.height)}px`);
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
