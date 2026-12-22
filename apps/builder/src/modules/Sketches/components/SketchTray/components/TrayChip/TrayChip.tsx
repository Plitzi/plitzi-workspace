import { useCallback } from 'react';

import { LIBRARY_DRAG } from '../../../../helpers/library';

import type { DragEvent } from 'react';

export type TrayChipProps = {
  /** What it puts down: a note, or an object of a kind. */
  what: 'note' | 'heading' | 'text' | 'button' | 'image' | 'input';
  icon: string;
  label: string;
  /** A click takes it in hand, to put down with the next click. */
  onPick: (what: TrayChipProps['what']) => void;
};

/** Something put down by dragging it off the tray onto the sketch, as Pizarra's pad of notes — or clicked, then placed. */
const TrayChip = ({ what, icon, label, onPick }: TrayChipProps) => {
  const handleClick = useCallback(() => onPick(what), [onPick, what]);

  const handleDragStart = useCallback(
    (e: DragEvent) => {
      if (what === 'note') {
        e.dataTransfer.setData(LIBRARY_DRAG.note, 'note');
      } else {
        e.dataTransfer.setData(LIBRARY_DRAG.object, what);
      }

      e.dataTransfer.effectAllowed = 'copy';
    },
    [what]
  );

  return (
    <button
      type="button"
      draggable
      aria-label={label}
      title={`${label}. Drag it to a place, or click it and then click the place`}
      className="text-ui-fg-muted hover:bg-ui-hover hover:text-ui-fg flex size-9 cursor-grab items-center justify-center rounded-lg text-sm active:cursor-grabbing"
      onClick={handleClick}
      onDragStart={handleDragStart}
    >
      <i className={icon} aria-hidden />
    </button>
  );
};

export default TrayChip;
