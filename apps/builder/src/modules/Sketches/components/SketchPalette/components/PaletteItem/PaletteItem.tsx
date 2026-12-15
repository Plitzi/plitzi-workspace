import clsx from 'clsx';
import { useCallback } from 'react';

import type { PaletteEntry } from '../../../../helpers/palette';

export type PaletteItemProps = {
  entry: PaletteEntry;
  active: boolean;
  /** Its group's name above it: the first of its group. */
  heading: boolean;
  onRun: (entry: PaletteEntry) => void;
  onHover: (id: string) => void;
};

/** One thing ⌘K found: what it does, its keys beside it, its group over the first of it. */
const PaletteItem = ({ entry, active, heading, onRun, onHover }: PaletteItemProps) => {
  const handleClick = useCallback(() => onRun(entry), [entry, onRun]);

  const handleHover = useCallback(() => onHover(entry.id), [entry.id, onHover]);

  return (
    <>
      {heading && <p className="text-ui-fg-subtle px-2 pt-2 pb-0.5 text-[11px] font-medium">{entry.group}</p>}
      <button
        id={`sketch-palette-${entry.id}`}
        type="button"
        role="option"
        aria-selected={active}
        className={clsx(
          'flex w-full cursor-pointer items-center justify-between gap-4 rounded-md px-2 py-1.5 text-left text-sm',
          {
            'bg-ui-active text-ui-fg': active,
            'text-ui-fg-muted': !active
          }
        )}
        onClick={handleClick}
        onPointerMove={handleHover}
      >
        <span className="truncate">{entry.label}</span>
        {entry.keys !== undefined && (
          <span className="text-ui-fg-subtle shrink-0 text-xs tabular-nums">{entry.keys}</span>
        )}
      </button>
    </>
  );
};

export default PaletteItem;
