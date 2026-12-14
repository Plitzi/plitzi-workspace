import { useCallback, useState } from 'react';

import { resizedPage } from '../helpers/pagePlace';
import { followPointer } from '../helpers/pointer';

import type { PagePlace } from '../helpers/pagePlace';
import type { Edges } from '../helpers/snapping';
import type { SketchPage } from '@plitzi/sdk-shared/sketch';
import type { PointerEvent as ReactPointerEvent } from 'react';

export type UsePagePlace = {
  /** Where the page is, and how large, while it is dragged by its title or resized by a handle. */
  place: PagePlace | undefined;
  beginPageMove: (e: ReactPointerEvent) => void;
  beginPageResize: (e: ReactPointerEvent, edges: Edges) => void;
};

/** A page moved by its title or resized by its handles: followed live, changed once when it is let go. */
const usePagePlace = (
  page: SketchPage,
  zoom: number,
  onPlace: (pageId: string, place: PagePlace) => void
): UsePagePlace => {
  const [place, setPlace] = useState<PagePlace>();

  const follow = useCallback(
    (e: ReactPointerEvent, placed: (dx: number, dy: number) => PagePlace) => {
      if (e.button !== 0) {
        return;
      }

      e.stopPropagation();
      const startX = e.clientX;
      const startY = e.clientY;
      let latest: PagePlace | undefined;
      const handleMove = (move: PointerEvent) => {
        latest = placed((move.clientX - startX) / zoom, (move.clientY - startY) / zoom);
        setPlace(latest);
      };
      const handleUp = (release?: PointerEvent) => {
        if (release && latest) {
          latest = placed((release.clientX - startX) / zoom, (release.clientY - startY) / zoom);
        }

        setPlace(undefined);
        if (latest) {
          onPlace(page.id, latest);
        }
      };
      followPointer(e, handleMove, handleUp);
    },
    [onPlace, page.id, zoom]
  );

  const beginPageMove = useCallback(
    (e: ReactPointerEvent) =>
      follow(e, (dx, dy) => ({
        x: Math.round(page.x + dx),
        y: Math.round(page.y + dy),
        width: page.width,
        height: page.height
      })),
    [follow, page.height, page.width, page.x, page.y]
  );

  const beginPageResize = useCallback(
    (e: ReactPointerEvent, edges: Edges) => {
      e.preventDefault();
      follow(e, (dx, dy) => resizedPage(page, edges, dx, dy));
    },
    [follow, page]
  );

  return { place, beginPageMove, beginPageResize };
};

export default usePagePlace;
