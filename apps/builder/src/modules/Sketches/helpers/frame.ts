import type { SketchBox } from '@plitzi/sdk-shared/sketch';

/** The page's canvas document: the frame the builder draws it in, inside `host`. */
export const frameDocumentOf = (host: HTMLElement | null): Document | undefined =>
  host?.querySelector('iframe')?.contentDocument ?? undefined;

const elementOf = (doc: Document, id: string): HTMLElement | null =>
  doc.querySelector<HTMLElement>(`[data-plitzi-el="${CSS.escape(id)}"]`);

/**
 * Moves the drawn elements to where a drag has them, on the element itself: over the page's CSS, without drawing the
 * canvas again — a drag is a frame each move, and the canvas is drawn once, when it ends.
 */
export const previewInFrame = (doc: Document, boxes: Record<string, SketchBox>): void => {
  for (const [id, box] of Object.entries(boxes)) {
    const element = elementOf(doc, id);
    if (!element) {
      continue;
    }

    element.style.setProperty('left', `${String(box.x)}px`, 'important');
    element.style.setProperty('top', `${String(box.y)}px`, 'important');
    element.style.setProperty('width', `${String(box.width)}px`, 'important');
    element.style.setProperty('height', `${String(box.height)}px`, 'important');
    // Over everything while it moves: carried across a band drawn later, it would pass under it and be lost.
    element.style.setProperty('z-index', '2147483000', 'important');
  }
};

/** Hands the elements a drag moved back to the page's CSS, once it says where they are. */
export const clearPreview = (doc: Document, ids: readonly string[]): void => {
  for (const id of ids) {
    const element = elementOf(doc, id);
    for (const property of ['left', 'top', 'width', 'height', 'z-index']) {
      element?.style.removeProperty(property);
    }
  }
};
