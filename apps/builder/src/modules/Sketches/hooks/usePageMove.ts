import { useCallback, useState } from 'react';

import type { SketchPage } from '@plitzi/sdk-shared/sketch';
import type { PointerEvent as ReactPointerEvent } from 'react';

export type UsePageMove = {
  /** Where the page is while it is dragged by its title. */
  at: { x: number; y: number } | undefined;
  beginPageMove: (e: ReactPointerEvent) => void;
};

/** A page moved on the sketch by its title: followed live, changed once when it is let go. */
const usePageMove = (
  page: SketchPage,
  zoom: number,
  onMove: (pageId: string, x: number, y: number) => void
): UsePageMove => {
  const [at, setAt] = useState<{ x: number; y: number }>();

  const beginPageMove = useCallback(
    (e: ReactPointerEvent) => {
      if (e.button !== 0) {
        return;
      }

      e.stopPropagation();
      const startX = e.clientX;
      const startY = e.clientY;
      let latest: { x: number; y: number } | undefined;
      const handleMove = (move: PointerEvent) => {
        latest = {
          x: Math.round(page.x + (move.clientX - startX) / zoom),
          y: Math.round(page.y + (move.clientY - startY) / zoom)
        };
        setAt(latest);
      };
      const handleUp = () => {
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', handleUp);
        setAt(undefined);
        if (latest) {
          onMove(page.id, latest.x, latest.y);
        }
      };
      window.addEventListener('pointermove', handleMove);
      window.addEventListener('pointerup', handleUp);
    },
    [onMove, page.id, page.x, page.y, zoom]
  );

  return { at, beginPageMove };
};

export default usePageMove;
