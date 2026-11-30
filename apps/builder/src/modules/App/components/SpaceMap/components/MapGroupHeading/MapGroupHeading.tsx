import clsx from 'clsx';
import { useCallback } from 'react';

import type { MapGroup } from '../../types';
import type { MouseEvent, PointerEvent } from 'react';

export type MapGroupHeadingProps = {
  group: MapGroup;
  /** A new page or folder made in it: the pages' frame only. */
  onAddPage?: () => void;
  onAddFolder?: () => void;
};

const ACTION =
  'flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-ui-fg-muted hover:bg-ui-hover hover:text-ui-fg';

// The heading's buttons are pressed, not the start of panning the canvas under them.
const keepPress = (e: PointerEvent) => e.stopPropagation();

const plural = (count: number, word: string): string => `${String(count)} ${word}${count === 1 ? '' : 's'}`;

const countOf = (group: MapGroup): string => {
  const count = group.children.length;
  if (group.kind === 'reach') {
    return plural(count, 'place');
  }

  return group.kind === 'site' ? plural(count, 'item') : plural(count, 'action');
};

/** A frame's words: what it holds, why, and how many — the heading of its group (`TreeCanvas`' `groups`). */
const MapGroupHeading = ({ group, onAddPage, onAddFolder }: MapGroupHeadingProps) => {
  const handleAddPage = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      onAddPage?.();
    },
    [onAddPage]
  );

  const handleAddFolder = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      onAddFolder?.();
    },
    [onAddFolder]
  );

  return (
    <div
      className="group relative flex h-full flex-col gap-1.5 overflow-hidden rounded-xl border border-transparent py-2 pr-1 pl-1"
      title={group.says}
    >
      {/* Room on the right for the canvas' fold button, which sits at a group heading's top right. */}
      <div className="flex items-center gap-2 pr-8">
        <i className={clsx(group.icon, 'text-ui-fg-muted text-sm')} />
        <span className="text-ui-fg truncate text-[13px] font-bold tracking-wide uppercase">{group.title}</span>
        <span className="ml-auto flex" onPointerDown={keepPress}>
          {onAddFolder && (
            <button type="button" className={ACTION} title="New folder" onClick={handleAddFolder}>
              <i className="fa-solid fa-folder-plus text-[11px]" />
            </button>
          )}
          {onAddPage && (
            <button type="button" className={ACTION} title="New page" onClick={handleAddPage}>
              <i className="fa-solid fa-plus text-[11px]" />
            </button>
          )}
        </span>
      </div>
      <span className="text-ui-fg-muted line-clamp-2 text-xs leading-snug">{group.says}</span>
      <span className="text-ui-fg-muted mt-auto text-xs">{countOf(group)}</span>
    </div>
  );
};

export default MapGroupHeading;
