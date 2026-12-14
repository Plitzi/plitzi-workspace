import clsx from 'clsx';
import { memo, useCallback, useState } from 'react';

import type { SketchReference } from '@plitzi/sdk-shared/sketch';
import type { PointerEvent as ReactPointerEvent } from 'react';

export type ReferenceViewProps = {
  reference: SketchReference;
  /** Its picture's address once its bytes are read; its preview until then. */
  url?: string;
  selected: boolean;
  zoom: number;
  onSelect: (referenceId: string) => void;
  onMove: (referenceId: string, x: number, y: number) => void;
};

/** A picture laid loose on the sketch to look at while working — never converted, never the space's. */
const ReferenceView = ({ reference, url, selected, zoom, onSelect, onMove }: ReferenceViewProps) => {
  const [at, setAt] = useState<{ x: number; y: number }>();

  const handlePointerDown = useCallback(
    (e: ReactPointerEvent) => {
      if (e.button !== 0) {
        return;
      }

      e.stopPropagation();
      onSelect(reference.id);
      const startX = e.clientX;
      const startY = e.clientY;
      let latest: { x: number; y: number } | undefined;
      const handleMove = (move: PointerEvent) => {
        latest = {
          x: Math.round(reference.x + (move.clientX - startX) / zoom),
          y: Math.round(reference.y + (move.clientY - startY) / zoom)
        };
        setAt(latest);
      };
      const handleUp = () => {
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', handleUp);
        setAt(undefined);
        if (latest) {
          onMove(reference.id, latest.x, latest.y);
        }
      };
      window.addEventListener('pointermove', handleMove);
      window.addEventListener('pointerup', handleUp);
    },
    [onMove, onSelect, reference.id, reference.x, reference.y, zoom]
  );

  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={`Reference: ${reference.title}`}
      className={clsx(
        'absolute cursor-move overflow-hidden rounded-sm bg-zinc-200 outline-sky-500',
        selected && 'outline'
      )}
      style={{
        left: at?.x ?? reference.x,
        top: at?.y ?? reference.y,
        width: reference.width,
        height: reference.height,
        zIndex: reference.z,
        outlineWidth: 2 / zoom
      }}
      onPointerDown={handlePointerDown}
    >
      <img
        alt=""
        draggable={false}
        className="pointer-events-none h-full w-full object-cover"
        src={url ?? reference.picture.preview}
      />
    </button>
  );
};

export default memo(ReferenceView);
