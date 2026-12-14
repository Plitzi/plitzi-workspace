import { useCallback, useEffect, useState } from 'react';

import { addObject, emptyLayer } from '../helpers/commands';
import { drawnAs } from '../helpers/fidelity';
import { newSketchNodeId } from '../helpers/ids';
import { isTyping } from '../helpers/keys';
import { isOnSketchUi } from '../helpers/pointer';
import { isPlacing, toolOfKey } from '../helpers/tools';

import type { SketchSelection } from '../helpers/selection';
import type { SketchTool } from '../helpers/tools';
import type { SketchFidelity, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';
import type { Dispatch, PointerEvent as ReactPointerEvent, RefObject, SetStateAction } from 'react';

/** One step of the zoom keys. */
const ZOOM_STEP = 1.25;

/** How long a hint stays. */
const HINT_MS = 2500;

export type UseSketchTools = {
  /** Something put down at a point of the sketch — off the tray — as the tool for it would put it. */
  putAt: (what: SketchTool, at: { x: number; y: number }) => void;
  /** Heard before anything under the pointer: a pan, or the tool in hand putting something down there. */
  handlePointerDownCapture: (e: ReactPointerEvent<HTMLElement>) => void;
  cursor: 'grab' | 'crosshair' | undefined;
  /** What a click with the tool in hand could not do, said for a moment. */
  hint: string | undefined;
};

export type SketchToolsOptions = {
  tool: SketchTool;
  setTool: Dispatch<SetStateAction<SketchTool>>;
  /** The editor: keys pressed in it, or with nothing focused, are the sketch's. */
  root: RefObject<HTMLElement | null>;
  pages: readonly SketchPage[];
  pageCount: number;
  /** How the pages it makes are drawn: the person's choice, in the library. */
  newPagesAs: SketchFidelity;
  componentId: string | undefined;
  change: (operations: SketchOperation[]) => unknown[];
  setSelection: (selection: SketchSelection) => void;
  toSketch: (clientX: number, clientY: number) => { x: number; y: number };
  zoomBy: (factor: number) => void;
  zoomTo: (zoom: number) => void;
  fit: () => void;
  grabbing: boolean;
  handlePanCapture: (e: ReactPointerEvent<HTMLElement>) => void;
  /** The person moved the view themselves: following someone ends. */
  onLook: () => void;
  /** + opens and closes the library. */
  onLibrary: () => void;
  /** K takes the laser up or puts it down. */
  onLaser: () => void;
  /** / opens the box to say something at the cursor. */
  onSay: () => void;
};

/**
 * The tool in hand, as on Pizarra and Figma: V selects, H (or space held) pans, P, A, N, T, R, B, I, L, F — or each
 * tool's number down the rail — put down a page, a layer, a note or an object where the next click is, then the tool
 * goes back to selecting; + opens the library, K takes the laser, / says something at the cursor. ⌘+ and ⌘− zoom, ⌘0 is 100%,
 * ⇧1 shows everything; Escape drops a tool that puts something down.
 */
const useSketchTools = ({
  tool,
  setTool,
  root,
  pages,
  pageCount,
  newPagesAs,
  componentId,
  change,
  setSelection,
  toSketch,
  zoomBy,
  zoomTo,
  fit,
  grabbing,
  handlePanCapture,
  onLook,
  onLibrary,
  onLaser,
  onSay
}: SketchToolsOptions): UseSketchTools => {
  const [hint, setHint] = useState<string>();

  useEffect(() => {
    if (!hint) {
      return undefined;
    }

    const timer = window.setTimeout(() => setHint(undefined), HINT_MS);

    return () => window.clearTimeout(timer);
  }, [hint]);

  // Heard on the window — a click on the sketch focuses nothing — but only when what has the focus is the sketch's.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const { target } = e;
      const ours = target === document.body || (target instanceof Node && root.current?.contains(target) === true);
      if (!ours || isTyping(target) || e.altKey) {
        return;
      }

      const command = e.metaKey || e.ctrlKey;
      if (command && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        zoomBy(ZOOM_STEP);
      } else if (command && (e.key === '-' || e.key === '_')) {
        e.preventDefault();
        zoomBy(1 / ZOOM_STEP);
      } else if (command && e.key === '0') {
        e.preventDefault();
        zoomTo(1);
      } else if (!command && (e.key === '+' || (e.shiftKey && e.code === 'Equal'))) {
        e.preventDefault();
        onLibrary();
      } else if (!command && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onLaser();
      } else if (!command && e.key === '/') {
        e.preventDefault();
        onSay();
      } else if (!command && e.shiftKey && e.code === 'Digit1') {
        e.preventDefault();
        fit();
      } else if (!command && !e.shiftKey && e.key === 'Escape') {
        // A tool that puts something down is dropped; the hand or select stays what it is.
        setTool(current => (isPlacing(current) ? 'select' : current));
      } else if (!command && !e.shiftKey && !e.repeat) {
        const picked = toolOfKey(e.key);
        if (picked) {
          e.preventDefault();
          setTool(picked);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [fit, onLaser, onLibrary, onSay, root, setTool, zoomBy, zoomTo]);

  const putAt = useCallback(
    (what: SketchTool, at: { x: number; y: number }) => {
      if (what === 'page') {
        const id = newSketchNodeId('page');
        if (
          change(
            drawnAs(
              [{ op: 'addPage', id, title: `Page ${String(pageCount + 1)}`, x: Math.round(at.x), y: Math.round(at.y) }],
              newPagesAs
            )
          ).length === 0
        ) {
          setSelection({ kind: 'page', pageId: id, nodeIds: [] });
        }
      } else if (what === 'note') {
        const id = newSketchNodeId('note');
        if (change([{ op: 'addNote', id, text: '', x: Math.round(at.x), y: Math.round(at.y) }]).length === 0) {
          setSelection({ kind: 'note', noteId: id });
        }
      } else if (what !== 'select' && what !== 'hand') {
        const page = pages.findLast(
          each => at.x >= each.x && at.x <= each.x + each.width && at.y >= each.y && at.y <= each.y + each.height
        );
        if (!page) {
          setHint('Put it on a page: a page holds what it is made of.');

          return;
        }

        const added =
          what === 'layer'
            ? emptyLayer(page, { x: at.x - page.x, y: at.y - page.y })
            : addObject(page, what, { x: at.x - page.x, y: at.y - page.y }, componentId, true);
        if (change(added.operations).length === 0) {
          setSelection({ kind: 'page', pageId: page.id, nodeIds: [added.id] });
        }
      }

      setTool('select');
    },
    [change, componentId, newPagesAs, pageCount, pages, setSelection, setTool]
  );

  const placeAt = useCallback((at: { x: number; y: number }) => putAt(tool, at), [putAt, tool]);

  const handlePointerDownCapture = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      // A press on the sketch's own controls is theirs: no pan, nothing put down.
      if (isOnSketchUi(e.target)) {
        return;
      }

      handlePanCapture(e);
      if (e.defaultPrevented) {
        onLook();

        return;
      }

      if (e.button !== 0 || !isPlacing(tool)) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();
      placeAt(toSketch(e.clientX, e.clientY));
    },
    [handlePanCapture, onLook, placeAt, toSketch, tool]
  );

  return {
    putAt,
    handlePointerDownCapture,
    cursor: grabbing ? 'grab' : isPlacing(tool) ? 'crosshair' : undefined,
    hint
  };
};

export default useSketchTools;
