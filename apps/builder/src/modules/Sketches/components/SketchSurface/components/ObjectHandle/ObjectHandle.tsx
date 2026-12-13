import clsx from 'clsx';
import { memo, useCallback } from 'react';

import type { SketchBox, SketchObject } from '../../../../model';
import type { PointerEvent as ReactPointerEvent } from 'react';

export type ObjectHandleProps = {
  object: SketchObject;
  /** Where a drag has it now, over where the sketch does. */
  box: SketchBox;
  selected: boolean;
  /** The surface's zoom: the outline is a screen pixel at any. */
  zoom: number;
  onPointerDown: (e: ReactPointerEvent, objectId: string) => void;
};

/**
 * What an object of the page is picked and moved by: a box over its drawn element, named for a reader by its kind and
 * words. Drawn above the canvas, never in it — the canvas is the space's elements, and nothing of the editor goes there.
 */
const ObjectHandle = ({ object, box, selected, zoom, onPointerDown }: ObjectHandleProps) => {
  const handlePointerDown = useCallback(
    (e: ReactPointerEvent) => onPointerDown(e, object.id),
    [object.id, onPointerDown]
  );
  const words = object.text.trim();

  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={words && object.kind !== 'image' ? `${object.kind}: ${words}` : object.kind}
      className={clsx('absolute cursor-move outline-sky-500 hover:outline focus-visible:outline', {
        outline: selected
      })}
      style={{
        left: box.x,
        top: box.y,
        width: box.width,
        height: box.height,
        zIndex: object.z,
        transform: box.rotation === 0 ? undefined : `rotate(${String(box.rotation)}deg)`,
        outlineWidth: (selected ? 2 : 1) / zoom
      }}
      onPointerDown={handlePointerDown}
    />
  );
};

export default memo(ObjectHandle);
