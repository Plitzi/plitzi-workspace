import { useCallback, useState } from 'react';

import { areaBetween, marqueeSelection } from '../helpers/marquee';
import { followPointer } from '../helpers/pointer';

import type { SketchPage } from '@plitzi/sdk-shared/sketch';
import type { PointerEvent as ReactPointerEvent } from 'react';

export type UseMarquee = {
  /** The rectangle being dragged, on the page, while it is. */
  area: { x: number; y: number; width: number; height: number } | undefined;
  /** A drag begun on the page's own ground: a rectangle that selects what it touches; a click, the page. */
  begin: (e: ReactPointerEvent) => void;
};

/** How far a press must move to be a rectangle rather than a click on the page, on screen. */
const CLICK = 4;

/**
 * Selecting by dragging a rectangle over the page's ground, as design tools do — ⇧ adds to what is selected; a click
 * there selects the page.
 */
const useMarquee = (
  page: SketchPage,
  zoom: number,
  selected: readonly string[],
  onSelect: (pageId: string, nodeIds: readonly string[], additive: boolean) => void
): UseMarquee => {
  const [area, setArea] = useState<UseMarquee['area']>();

  const begin = useCallback(
    (e: ReactPointerEvent) => {
      const ground = e.currentTarget.getBoundingClientRect();
      const toPage = (clientX: number, clientY: number) => ({
        x: (clientX - ground.left) / zoom,
        y: (clientY - ground.top) / zoom
      });
      const from = toPage(e.clientX, e.clientY);
      const startX = e.clientX;
      const startY = e.clientY;
      const additive = e.shiftKey;
      let latest: UseMarquee['area'];
      e.stopPropagation();
      const handleMove = (move: PointerEvent) => {
        if (Math.hypot(move.clientX - startX, move.clientY - startY) < CLICK && !latest) {
          return;
        }

        latest = areaBetween(from, toPage(move.clientX, move.clientY));
        setArea(latest);
      };
      const handleUp = () => {
        setArea(undefined);
        if (!latest) {
          onSelect(page.id, [], false);

          return;
        }

        const found = marqueeSelection(page, latest);
        onSelect(page.id, additive ? [...new Set([...selected, ...found])] : found, additive);
      };
      followPointer(e, handleMove, handleUp);
    },
    [onSelect, page, selected, zoom]
  );

  return { area, begin };
};

export default useMarquee;
