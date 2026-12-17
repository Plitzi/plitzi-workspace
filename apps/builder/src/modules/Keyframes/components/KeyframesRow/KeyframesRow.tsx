import clsx from 'clsx';
import { useCallback } from 'react';

export type KeyframesRowProps = {
  name: string;
  frames: number;
  /** How many classes play it. */
  playedBy: number;
  open: boolean;
  onOpen: (name: string) => void;
};

/** A keyframes of the space in the list: its name, its frames, and how many classes play it — opened to edit it. */
const KeyframesRow = ({ name, frames, playedBy, open, onOpen }: KeyframesRowProps) => {
  const handleClick = useCallback(() => onOpen(name), [name, onOpen]);

  return (
    <button
      type="button"
      aria-expanded={open}
      className={clsx(
        'hover:bg-ui-hover flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left',
        open && 'bg-ui-active'
      )}
      onClick={handleClick}
    >
      <i className="fa-solid fa-wave-square text-ui-fg-subtle text-xs" aria-hidden />
      <span className="text-ui-fg min-w-0 grow truncate text-xs font-medium">{name}</span>
      <span className="text-ui-fg-subtle shrink-0 text-[11px]">
        {`${String(frames)} frame${frames === 1 ? '' : 's'} · ${playedBy === 0 ? 'unplayed' : `${String(playedBy)} class${playedBy === 1 ? '' : 'es'}`}`}
      </span>
    </button>
  );
};

export default KeyframesRow;
