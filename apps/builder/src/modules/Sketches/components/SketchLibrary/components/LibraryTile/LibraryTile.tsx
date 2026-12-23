import clsx from 'clsx';
import { useCallback } from 'react';

import { LIBRARY_DRAG } from '../../../../helpers/library';

import type { LibraryDragKind } from '../../../../helpers/library';
import type { DragEvent, ReactNode } from 'react';

export type LibraryTileProps = {
  kind: LibraryDragKind;
  id: string;
  title: string;
  what: string;
  preview: ReactNode;
  /** Starred: first in the library. A tile without it cannot be starred. */
  starred?: boolean;
  onStar?: (id: string) => void;
  /** Buttons of its own, over its preview: a kept block's. */
  actions?: ReactNode;
  onPick: (kind: LibraryDragKind, id: string) => void;
};

/**
 * A block or a page template of the library: its preview, its name and what it is for. A click puts it down, a drag
 * puts it where it is let go; the star keeps it first.
 */
const LibraryTile = ({ kind, id, title, what, preview, starred, onStar, actions, onPick }: LibraryTileProps) => {
  const handlePick = useCallback(() => onPick(kind, id), [id, kind, onPick]);

  const handleStar = useCallback(() => onStar?.(id), [id, onStar]);

  const handleDragStart = useCallback(
    (e: DragEvent) => {
      e.dataTransfer.setData(LIBRARY_DRAG[kind], id);
      e.dataTransfer.effectAllowed = 'copy';
    },
    [id, kind]
  );

  return (
    <li className="group/tile relative">
      <button
        type="button"
        draggable
        title={`${what}. Click to add, or drag it to a place`}
        className="hover:bg-ui-hover flex w-full cursor-grab flex-col gap-1.5 rounded-lg p-1.5 text-left"
        onClick={handlePick}
        onDragStart={handleDragStart}
      >
        {preview}
        <span className="text-ui-fg truncate text-xs font-medium">{title}</span>
        <span className="text-ui-fg-subtle line-clamp-2 text-[11px] leading-snug">{what}</span>
      </button>
      {actions}
      {onStar && (
        <button
          type="button"
          aria-label={starred ? `Unstar ${title}` : `Star ${title} to show it first`}
          aria-pressed={starred}
          title={starred ? 'Starred: shown first' : 'Star it to show it first'}
          className={clsx(
            'bg-ui-panel absolute top-2.5 right-2.5 flex size-6 cursor-pointer items-center justify-center rounded-md text-xs shadow-sm',
            {
              'text-amber-700 dark:text-amber-400': starred,
              'text-ui-fg-subtle opacity-0 group-hover/tile:opacity-100 focus-visible:opacity-100': !starred
            }
          )}
          onClick={handleStar}
        >
          <i className={starred ? 'fa-solid fa-star' : 'fa-regular fa-star'} aria-hidden />
        </button>
      )}
    </li>
  );
};

export default LibraryTile;
