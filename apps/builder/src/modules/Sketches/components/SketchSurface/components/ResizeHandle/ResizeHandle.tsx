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
  const reach = usePointerReach();
  const size = reach.handle / zoom;
  const around = Math.max(reach.reach, reach.handle) / zoom;

  // What a press takes, as far as the pointer reaches, and inside it the handle as drawn.
  return (
    <div
      aria-hidden
      className="absolute flex items-center justify-center group-data-[hand=true]/sketch:pointer-events-none"
      style={{
        left: x - around / 2,
        top: y - around / 2,
        width: around,
        height: around,
        cursor,
        // Over every handle of the page — whose order is each one's place in it, and whose outline would cover it —
        // and under the floating tools.
        zIndex: 2147482000
      }}
      onPointerDown={handlePointerDown}
    >
      <div
        className="shrink-0 rounded-xs border border-sky-500 bg-white"
        style={{ width: size, height: size, borderWidth: 1 / zoom }}
      />
    </div>
  );
};

export default ResizeHandle;
