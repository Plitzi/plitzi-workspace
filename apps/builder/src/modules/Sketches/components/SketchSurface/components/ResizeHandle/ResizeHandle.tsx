import { useCallback } from 'react';

import usePointerReach from '../../../../hooks/usePointerReach';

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

/** A corner or side of the selected object, pulled to resize it. */
const ResizeHandle = ({ edges, x, y, zoom, cursor, onPointerDown }: ResizeHandleProps) => {
  const handlePointerDown = useCallback((e: ReactPointerEvent) => onPointerDown(e, edges), [edges, onPointerDown]);
  const size = usePointerReach().handle / zoom;

  return (
    <div
      aria-hidden
      className="absolute rounded-xs border border-sky-500 bg-white group-data-[hand=true]/sketch:pointer-events-none"
      style={{
        left: x - size / 2,
        top: y - size / 2,
        width: size,
        height: size,
        cursor,
        borderWidth: 1 / zoom,
        // Over every handle of the page — whose order is each one's place in it, and whose outline would cover it —
        // and under the floating tools.
        zIndex: 2147482000
      }}
      onPointerDown={handlePointerDown}
    />
  );
};

export default ResizeHandle;
