import { useCallback } from 'react';

import type { Edges } from '../../../../helpers/snapping';
import type { PointerEvent as ReactPointerEvent } from 'react';

export type ResizeHandleProps = {
  edges: Edges;
  /** Where the handle sits on the selected box, in page pixels. */
  x: number;
  y: number;
  zoom: number;
  cursor: string;
  onPointerDown: (e: ReactPointerEvent, edges: Edges) => void;
};

/** How large a handle is drawn, on screen. */
const SIZE = 8;

/** A corner or side of the selected object, pulled to resize it. */
const ResizeHandle = ({ edges, x, y, zoom, cursor, onPointerDown }: ResizeHandleProps) => {
  const handlePointerDown = useCallback((e: ReactPointerEvent) => onPointerDown(e, edges), [edges, onPointerDown]);
  const size = SIZE / zoom;

  return (
    <div
      aria-hidden
      className="absolute rounded-xs border border-sky-500 bg-white"
      style={{ left: x - size / 2, top: y - size / 2, width: size, height: size, cursor, borderWidth: 1 / zoom }}
      onPointerDown={handlePointerDown}
    />
  );
};

export default ResizeHandle;
