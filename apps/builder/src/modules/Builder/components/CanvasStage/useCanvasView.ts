import { useCallback, useLayoutEffect, useState } from 'react';

import { canvasViewOf } from '../../helpers/canvasView';

import type { CanvasView, CanvasZoom } from '../../helpers/canvasView';
import type { DisplayMode } from '@plitzi/sdk-shared';
import type { RefObject } from 'react';

/**
 * How the canvas is drawn in `room`, in numbers, followed as the panels open, close and are dragged: for what tells of
 * it — the header's zoom, what is drawn over the page — and never what sizes it, which is CSS (`canvasSizeOf`). None
 * until it is measured, and none ever for one that is not `fitted`: its size is given by whoever places it.
 */
const useCanvasView = (
  room: RefObject<HTMLElement | null>,
  { displayMode, zoom, fitted }: { displayMode: DisplayMode; zoom: CanvasZoom; fitted: boolean }
): CanvasView | undefined => {
  const [width, setWidth] = useState(0);
  const measure = useCallback(() => setWidth(room.current?.clientWidth ?? 0), [room]);

  useLayoutEffect(() => {
    const element = room.current;
    if (!fitted || !element) {
      return undefined;
    }

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);

    return () => observer.disconnect();
  }, [fitted, measure, room]);

  return fitted && width > 0 ? canvasViewOf(width, displayMode, zoom) : undefined;
};

export default useCanvasView;
