import { useCallback, useRef, useState } from 'react';

import { groupOf, marqueeGroup, selectionOfGroup } from '../helpers/group';
import { areaBetween } from '../helpers/marquee';
import { followPointer } from '../helpers/pointer';

import type { SketchItem } from '../helpers/group';
import type { SketchSelection } from '../helpers/selection';
import type { SketchArea } from '@plitzi/sdk-shared/sketch';
import type { SketchPage } from '@plitzi/sdk-shared/sketch';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';

export type UseSketchMarquee = {
  /** The rectangle being dragged, on the sketch, while it is. */
  area: SketchArea | undefined;
  /** A press on the sketch's own ground: a rectangle that selects what it touches; a click, nothing. */
  begin: (e: ReactPointerEvent<HTMLElement>) => void;
  /** Whether the press now ending was one: its end is the rectangle's, never a click on the ground. */
  pressing: RefObject<boolean>;
};

/** How far a press must move to be a rectangle rather than a click on the ground, on screen. */
const CLICK = 4;

/**
 * Selecting by dragging a rectangle over the sketch's ground, as design tools do: the pages, loose elements, notes and
 * references it touches — ⇧ adds to what is selected. The hand, the space bar or the middle button pan instead.
 */
const useSketchMarquee = (
  items: readonly SketchItem[],
  pages: Record<string, SketchPage>,
  viewport: { x: number; y: number; zoom: number },
  selection: SketchSelection,
  onSelect: (selection: SketchSelection) => void
): UseSketchMarquee => {
  const [area, setArea] = useState<SketchArea>();
  const pressing = useRef(false);

  const begin = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      if (e.button !== 0 || e.target !== e.currentTarget) {
        return;
      }

      const ground = e.currentTarget.getBoundingClientRect();
      const toSketch = (clientX: number, clientY: number) => ({
        x: (clientX - ground.left - viewport.x) / viewport.zoom,
        y: (clientY - ground.top - viewport.y) / viewport.zoom
      });
      const from = toSketch(e.clientX, e.clientY);
      const startX = e.clientX;
      const startY = e.clientY;
      const before = e.shiftKey ? groupOf(selection) : undefined;
      let latest: SketchArea | undefined;
      pressing.current = true;
      const handleMove = (move: PointerEvent) => {
        if (!latest && Math.hypot(move.clientX - startX, move.clientY - startY) < CLICK) {
          return;
        }

        latest = areaBetween(from, toSketch(move.clientX, move.clientY));
        setArea(latest);
      };
      const handleEnd = () => {
        pressing.current = false;
        setArea(undefined);
        if (!latest) {
          if (!before) {
            onSelect(undefined);
          }

          return;
        }

        onSelect(selectionOfGroup(marqueeGroup(items, latest, before), items, pages));
      };
      followPointer(e, handleMove, handleEnd);
    },
    [items, onSelect, pages, selection, viewport]
  );

  return { area, begin, pressing };
};

export default useSketchMarquee;
