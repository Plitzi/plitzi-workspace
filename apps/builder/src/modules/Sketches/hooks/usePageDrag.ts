import { useCallback, useLayoutEffect, useRef, useState } from 'react';

import { dragTo, reorderTo, startDrag } from '../helpers/drag';
import { clearPreview, frameDocumentOf, previewInFrame } from '../helpers/frame';
import { containerAt, landing, offPage } from '../helpers/landing';
import { followPointer } from '../helpers/pointer';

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
 * frame, and the sketch is changed once, when the pointer is let go — one step of undo. What is let go outside what
 * holds it goes into what is under it (`landing`), as a design tool's frames take what is dropped on them.
 */
const usePageDrag = (
  page: SketchPage,
  zoom: number,
  canvasHost: RefObject<HTMLElement | null>,
  onCommit: (boxes: Record<string, SketchBox>) => void,
  /** What is being moved, drawn on the page, while it is — told to the others; nothing when it ends. */
  onMoving?: (boxes: Record<string, SketchBox>) => void,
  /**
   * What was dragged let go somewhere that changes what holds it — or a member carried in its column, row or grid: the
   * steps that take it there.
   */
  onReorder?: (operations: SketchOperation[]) => void,
  /** What was dragged let go off the page: each moved node's box on the page as it was let go. */
  onCarryOut?: (drawn: Record<string, SketchBox>) => void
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
        setDraft(undefined);
        setGuides([]);
        onMoving?.({});
        // The drawn elements handed back to the page's CSS whatever comes of it: a drop that changes nothing would
        // leave them where they were let go, away from their handles.
        const doc = frameDocumentOf(canvasHost.current);
        if (doc && previewed.current.length > 0) {
          clearPreview(doc, previewed.current);
          previewed.current = [];
        }

        const moved = Object.keys(session.origin);
        const [carried] = moved;
        const drawnMoved = Object.fromEntries(moved.flatMap(id => (latestDrawn?.[id] ? [[id, latestDrawn[id]]] : [])));
        if (session.kind !== 'resize' && onCarryOut && offPage(page, Object.values(drawnMoved))) {
          onCarryOut(drawnMoved);
        } else if (session.kind === 'reorder' && carried && latestDrawn?.[carried]) {
          const box = latestDrawn[carried];
          const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
          // Let go in its column, row or grid: another place in it. Anywhere else: out of it, where it was let go.
          const steps =
            containerAt(page, middle, [carried]) === page.nodes[carried].parentId
              ? reorderTo(page, carried, middle)
              : landing(page, { [carried]: box }, {});
          if (steps.length > 0) {
            onReorder?.(steps);
          }
        } else if (session.kind === 'move' && latest && latestDrawn) {
          // Let go outside what held it, it leaves it for what is under it: never left drawn outside its layer.
          const drawnMoved = Object.fromEntries(
            moved.flatMap(id => (latestDrawn?.[id] ? [[id, latestDrawn[id]]] : []))
          );
          const steps = landing(page, drawnMoved, latest);
          if (steps.some(step => step.op !== 'update')) {
            onReorder?.(steps);
          } else {
            onCommit(latest);
          }
        } else if (latest) {
          onCommit(latest);
        }
      };
      followPointer(e, handleMove, handleUp);
    },
    [canvasHost, onCarryOut, onCommit, onMoving, onReorder, page]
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
