import { useCallback, useLayoutEffect, useRef, useState } from 'react';

import { dragTo, reorderTo, startDrag } from '../helpers/drag';
import { clearPreview, frameDocumentOf, previewInFrame } from '../helpers/frame';

import type { DragSession } from '../helpers/drag';
import type { Edges, Guide } from '../helpers/snapping';
import type { SketchBox, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';

export type UsePageDrag = {
  /** Where the drag has each node it moves drawn on the page, until it ends. */
  draft: Record<string, SketchBox> | undefined;
  guides: Guide[];
  beginMove: (e: ReactPointerEvent, nodeIds: readonly string[]) => void;
  beginResize: (e: ReactPointerEvent, nodeId: string, edges: Edges) => void;
  /** Carry a member of a column, row or grid to another place in it. */
  beginReorder: (e: ReactPointerEvent, nodeId: string) => void;
};

/**
 * Moving and resizing a page's objects by hand: the handles follow the pointer, the drawn elements are moved in their
 * frame, and the sketch is changed once, when the pointer is let go — one step of undo.
 */
const usePageDrag = (
  page: SketchPage,
  zoom: number,
  canvasHost: RefObject<HTMLElement | null>,
  onCommit: (boxes: Record<string, SketchBox>) => void,
  /** What is being moved, drawn on the page, while it is — told to the others; nothing when it ends. */
  onMoving?: (boxes: Record<string, SketchBox>) => void,
  /** A member carried in its column, row or grid let go: the steps that take it to where it was dropped. */
  onReorder?: (operations: SketchOperation[]) => void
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
      let latestDrawn: Record<string, SketchBox> | undefined;
      let pending = 0;

      const handleMove = (move: PointerEvent) => {
        cancelAnimationFrame(pending);
        pending = requestAnimationFrame(() => {
          const result = dragTo(session, { x: move.clientX, y: move.clientY }, move.metaKey || move.ctrlKey);
          latest = result.boxes;
          latestDrawn = result.drawn;
          setDraft(result.drawn);
          onMoving?.(result.drawn);
          setGuides(result.guides);
          const doc = frameDocumentOf(canvasHost.current);
          if (doc) {
            previewInFrame(doc, result.drawn);
            previewed.current = Object.keys(result.drawn);
          }
        });
      };
      const handleUp = () => {
        cancelAnimationFrame(pending);
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', handleUp);
        setDraft(undefined);
        setGuides([]);
        onMoving?.({});
        const [carried] = Object.keys(session.origin);
        if (session.kind === 'reorder' && carried && latestDrawn?.[carried]) {
          const box = latestDrawn[carried];
          const steps = reorderTo(page, carried, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
          if (steps.length > 0) {
            onReorder?.(steps);
          }
        } else if (latest) {
          onCommit(latest);
        }
      };
      window.addEventListener('pointermove', handleMove);
      window.addEventListener('pointerup', handleUp);
    },
    [canvasHost, onCommit, onMoving, onReorder, page]
  );

  const beginMove = useCallback(
    (e: ReactPointerEvent, nodeIds: readonly string[]) =>
      run(e, startDrag(page, nodeIds, { x: e.clientX, y: e.clientY }, zoom, 'move')),
    [page, run, zoom]
  );

  const beginResize = useCallback(
    (e: ReactPointerEvent, nodeId: string, edges: Edges) =>
      run(e, startDrag(page, [nodeId], { x: e.clientX, y: e.clientY }, zoom, 'resize', edges)),
    [page, run, zoom]
  );

  const beginReorder = useCallback(
    (e: ReactPointerEvent, nodeId: string) =>
      run(e, startDrag(page, [nodeId], { x: e.clientX, y: e.clientY }, zoom, 'reorder')),
    [page, run, zoom]
  );

  return { draft, guides, beginMove, beginResize, beginReorder };
};

export default usePageDrag;
