import { useCallback, useState } from 'react';

import { dragTo, startDrag } from '../helpers/drag';
import { dragGhost, frameDocumentOf } from '../helpers/frame';
import { copiedTo, landing, offPage } from '../helpers/landing';
import { paintOf } from '../helpers/pageSchema';
import { fidelityUnder, followPointer } from '../helpers/pointer';

import type { DragSession } from '../helpers/drag';
import type { DragGhost } from '../helpers/frame';
import type { Edges, Guide } from '../helpers/snapping';
import type { SketchBox, SketchFidelity, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';

export type UsePageDrag = {
  /** Where the drag has each node it moves drawn on the page, until it ends. */
  draft: Record<string, SketchBox> | undefined;
  guides: Guide[];
  beginMove: (e: ReactPointerEvent, nodeIds: readonly string[]) => void;
  beginResize: (e: ReactPointerEvent, nodeId: string, edges: Edges) => void;
};

/**
 * How the nodes a drag moves are painted over a page drawn as `fidelity`: a design starts from the words its frame
 * sets (the space's font and colour), as a wireframe's greys replaced them.
 */
const paintsAs = (
  doc: Document,
  page: SketchPage,
  ids: readonly string[],
  fidelity: SketchFidelity
): Record<string, string[]> => {
  const view = doc.defaultView;
  const body = view ? view.getComputedStyle(doc.body) : undefined;
  const words = fidelity === 'design' && body ? [`font-family:${body.fontFamily}`, `color:${body.color}`] : [];

  return Object.fromEntries(
    ids.flatMap(id =>
      Object.hasOwn(page.nodes, id) ? [[id, [...words, ...paintOf(page, page.nodes[id], fidelity)]]] : []
    )
  );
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
  /** What was dragged let go somewhere that changes what holds it, or frees what held it: the steps that write it. */
  onReorder?: (operations: SketchOperation[]) => void,
  /** What was dragged let go off the page: each moved node's box on the page as it was let go. */
  onCarryOut?: (drawn: Record<string, SketchBox>) => void,
  /** ⌥ held as the drag began: copies are let go instead, the originals left where they were — the copies' names. */
  onCopied?: (operations: SketchOperation[], ids: string[]) => void
): UsePageDrag => {
  const [draft, setDraft] = useState<Record<string, SketchBox>>();
  const [guides, setGuides] = useState<Guide[]>([]);

  const run = useCallback(
    (e: ReactPointerEvent, session: DragSession) => {
      e.preventDefault();
      e.stopPropagation();
      let latest: Record<string, SketchBox> | undefined;
      let latestDrawn: Record<string, SketchBox> | undefined;
      let pending = 0;
      let ghost: DragGhost | undefined;
      // ⌥ held as it begins, as in design tools: what is let go is copies.
      const copying = e.altKey;
      // Over a page drawn the other way — a wireframe, a design, the loose ground — what moves is drawn as it will be.
      const own = page.fidelity ?? 'design';
      let shownAs: SketchFidelity = own;

      const handleMove = (move: PointerEvent) => {
        cancelAnimationFrame(pending);
        pending = requestAnimationFrame(() => {
          const result = dragTo(session, { x: move.clientX, y: move.clientY }, move.metaKey || move.ctrlKey);
          latest = result.boxes;
          latestDrawn = result.drawn;
          setDraft(result.drawn);
          onMoving?.(result.drawn);
          setGuides(result.guides);
          // What moves is drawn as copies over the page, never cut by it: made at the first move, followed after.
          const host = canvasHost.current?.parentElement;
          const doc = frameDocumentOf(canvasHost.current);
          if (!ghost && doc && host) {
            ghost = dragGhost(doc, host, Object.keys(result.drawn));
          }

          ghost?.move(result.drawn);
          const under = fidelityUnder(host?.ownerDocument ?? document, move.clientX, move.clientY) ?? 'design';
          if (ghost && doc && under !== shownAs) {
            shownAs = under;
            ghost.restyle(under === own ? undefined : paintsAs(doc, page, Object.keys(result.drawn), under));
          }
        });
      };
      const handleUp = (release?: PointerEvent) => {
        cancelAnimationFrame(pending);
        // Let go before the last move was drawn — a quick drag: it lands where the pointer was let go, never a frame
        // behind it.
        if (release) {
          const result = dragTo(
            session,
            { x: release.clientX, y: release.clientY },
            release.metaKey || release.ctrlKey
          );
          latest = result.boxes;
          latestDrawn = result.drawn;
        }

        setDraft(undefined);
        setGuides([]);
        onMoving?.({});
        // The elements shown again where the page has them, whatever comes of the drop.
        ghost?.remove();
        ghost = undefined;

        const moved = Object.keys(session.origin);
        if (copying && session.kind === 'move' && latest && onCopied) {
          const copied = copiedTo(page, latest);
          onCopied(copied.operations, copied.ids);

          return;
        }

        const drawnMoved = Object.fromEntries(moved.flatMap(id => (latestDrawn?.[id] ? [[id, latestDrawn[id]]] : [])));
        if (session.kind !== 'resize' && onCarryOut && offPage(page, Object.values(drawnMoved))) {
          onCarryOut(drawnMoved);
        } else if (session.kind === 'move' && latest && latestDrawn) {
          // Let go outside what held it, it leaves it for what is under it: never left drawn outside its layer.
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
    [canvasHost, onCarryOut, onCommit, onCopied, onMoving, onReorder, page]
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

  return { draft, guides, beginMove, beginResize };
};

export default usePageDrag;
