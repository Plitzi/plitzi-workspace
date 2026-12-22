import { useCallback, useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';

import { canvasViewOf } from '../../helpers/canvasView';

import type { CanvasView, CanvasZoom } from '../../helpers/canvasView';
import type { DisplayMode } from '@plitzi/sdk-shared';
import type { RefObject } from 'react';

/**
 * How the canvas is drawn in `room`, followed as the panels open, close and are dragged. None until it is measured,
 * and none ever for one that is not `fitted`: its size is given by whoever places it.
 *
 * It reads the room's width alone, and what it answers never changes that: there is no loop. The new size is committed
 * before the browser paints the panel's (`flushSync` in the observer), so no frame shows the old canvas in the new room.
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
    const observer = new ResizeObserver(() => flushSync(measure));
    observer.observe(element);

    return () => observer.disconnect();
  }, [fitted, measure, room]);

  return fitted && width > 0 ? canvasViewOf(width, displayMode, zoom) : undefined;
};

export default useCanvasView;
