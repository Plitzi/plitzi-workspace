import { useCallback, useLayoutEffect, useRef, useState } from 'react';

import { dragTo, startDrag } from '../helpers/drag';
import { clearPreview, frameDocumentOf, previewInFrame } from '../helpers/frame';

import type { DragSession } from '../helpers/drag';
import type { Edges, Guide } from '../helpers/snapping';
import type { SketchBox, SketchPage } from '../model';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';

export type UsePageDrag = {
  /** Where the drag has each object it moves, until it ends. */
  draft: Record<string, SketchBox> | undefined;
  guides: Guide[];
  beginMove: (e: ReactPointerEvent, objectIds: readonly string[]) => void;
  beginResize: (e: ReactPointerEvent, objectId: string, edges: Edges) => void;
};

/**
 * Moving and resizing a page's objects by hand: the handles follow the pointer, the drawn elements are moved in their
 * frame, and the sketch is changed once, when the pointer is let go — one step of undo. `measure` frames the drag.
 */
const usePageDrag = (
  page: SketchPage,
  zoom: number,
  canvasHost: RefObject<HTMLElement | null>,
  onCommit: (boxes: Record<string, SketchBox>) => void,
  measure: { start: () => void; stop: () => void }
): UsePageDrag => {
  const [draft, setDraft] = useState<Record<string, SketchBox>>();
  const [guides, setGuides] = useState<Guide[]>([]);
  const previewed = useRef<string[]>([]);

  // The page's CSS has them where the drag left them now: the elements are handed back to it.
  useLayoutEffect(() => {
    const doc = frameDocumentOf(canvasHost.current);
    if (doc && previewed.current.length > 0) {
      clearPreview(doc, previewed.current);
      previewed.current = [];
    }
  }, [page, canvasHost]);

  const run = useCallback(
    (e: ReactPointerEvent, session: DragSession) => {
      e.preventDefault();
      e.stopPropagation();
      let latest: Record<string, SketchBox> | undefined;
      let pending = 0;
      measure.start();

      const handleMove = (move: PointerEvent) => {
        cancelAnimationFrame(pending);
        pending = requestAnimationFrame(() => {
          const result = dragTo(session, { x: move.clientX, y: move.clientY }, move.metaKey || move.ctrlKey);
          latest = result.boxes;
          setDraft(result.boxes);
          setGuides(result.guides);
          const doc = frameDocumentOf(canvasHost.current);
          if (doc) {
            previewInFrame(doc, result.boxes);
            previewed.current = Object.keys(result.boxes);
          }
        });
      };
      const handleUp = () => {
        cancelAnimationFrame(pending);
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', handleUp);
        measure.stop();
        setDraft(undefined);
        setGuides([]);
        if (latest) {
          onCommit(latest);
        }
      };
      window.addEventListener('pointermove', handleMove);
      window.addEventListener('pointerup', handleUp);
    },
    [canvasHost, measure, onCommit]
  );

  const beginMove = useCallback(
    (e: ReactPointerEvent, objectIds: readonly string[]) =>
      run(e, startDrag(page, objectIds, { x: e.clientX, y: e.clientY }, zoom, 'move')),
    [page, run, zoom]
  );

  const beginResize = useCallback(
    (e: ReactPointerEvent, objectId: string, edges: Edges) =>
      run(e, startDrag(page, [objectId], { x: e.clientX, y: e.clientY }, zoom, 'resize', edges)),
    [page, run, zoom]
  );

  return { draft, guides, beginMove, beginResize };
};

export default usePageDrag;
