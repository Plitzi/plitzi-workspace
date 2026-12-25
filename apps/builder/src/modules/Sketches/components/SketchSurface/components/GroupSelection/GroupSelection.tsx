import { useCallback, useRef } from 'react';

import { boundsOf } from '@plitzi/sdk-shared/sketch';

import { SKETCH_UI, followPointer } from '../../../../helpers/pointer';
import GroupTools from '../../../SelectionTools/components/GroupTools';

import type { GroupAlign, SketchItem } from '../../../../helpers/group';
import type { PointerEvent as ReactPointerEvent } from 'react';

export type GroupSelectionProps = {
  /** What is selected, where it is — before a drag moves it. */
  items: readonly SketchItem[];
  /** How far a drag has them, while it does. */
  shift: { x: number; y: number } | undefined;
  said: string;
  zoom: number;
  onShift: (shift: { x: number; y: number } | undefined) => void;
  /** Let go after a drag: moved by that much. */
  onMoved: (dx: number, dy: number) => void;
  /** A click without a drag: the one thing under it, alone. */
  onPick: (item: SketchItem) => void;
  onAlign: (align: GroupAlign) => void;
  onDelete: () => void;
};

/** How far a press must move to be a drag rather than a click, on screen. */
const CLICK = 4;

/**
 * Several things selected at once, as a design tool draws them: each outlined, the rectangle around them dragged to
 * move them all together (a click picks the one under it), their tools above.
 */
const GroupSelection = ({
  items,
  shift,
  said,
  zoom,
  onShift,
  onMoved,
  onPick,
  onAlign,
  onDelete
}: GroupSelectionProps) => {
  const around = boundsOf(items.map(item => item.box));
  const box = useRef<HTMLDivElement>(null);

  const handlePointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) {
        return;
      }

      e.stopPropagation();
      const startX = e.clientX;
      const startY = e.clientY;
      let moved: { x: number; y: number } | undefined;
      const handleMove = (move: PointerEvent) => {
        if (!moved && Math.hypot(move.clientX - startX, move.clientY - startY) < CLICK) {
          return;
        }

        moved = { x: (move.clientX - startX) / zoom, y: (move.clientY - startY) / zoom };
        onShift(moved);
      };
      const handleEnd = () => {
        onShift(undefined);
        if (moved) {
          onMoved(moved.x, moved.y);

          return;
        }

        // A click: the topmost thing under it, of those selected.
        const rect = box.current?.getBoundingClientRect();
        if (!rect || !around) {
          return;
        }

        const at = { x: around.x + (startX - rect.left) / zoom, y: around.y + (startY - rect.top) / zoom };
        const under = items.findLast(
          item =>
            at.x >= item.box.x &&
            at.x <= item.box.x + item.box.width &&
            at.y >= item.box.y &&
            at.y <= item.box.y + item.box.height
        );
        if (under) {
          onPick(under);
        }
      };
      followPointer(e, handleMove, handleEnd);
    },
    [around, items, onMoved, onPick, onShift, zoom]
  );

  if (!around) {
    return null;
  }

  const dx = shift?.x ?? 0;
  const dy = shift?.y ?? 0;

  return (
    <>
      {items.map(item => (
        <div
          key={`${item.kind}:${item.id}`}
          aria-hidden
          className="pointer-events-none! absolute outline outline-sky-500"
          style={{
            left: item.box.x + dx,
            top: item.box.y + dy,
            width: item.box.width,
            height: item.box.height,
            outlineWidth: 2 / zoom,
            zIndex: 2147482000
          }}
        />
      ))}
      <div
        {...SKETCH_UI}
        ref={box}
        role="group"
        aria-label={`${said} selected. Drag to move them together`}
        className="absolute cursor-move outline-sky-500 outline-dashed"
        style={{
          left: around.x + dx,
          top: around.y + dy,
          width: around.width,
          height: around.height,
          outlineWidth: 1 / zoom,
          zIndex: 2147482500
        }}
        onPointerDown={handlePointerDown}
      >
        {shift === undefined && <GroupTools said={said} zoom={zoom} onAlign={onAlign} onDelete={onDelete} />}
      </div>
    </>
  );
};

export default GroupSelection;
