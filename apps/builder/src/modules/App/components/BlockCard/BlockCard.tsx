import clsx from 'clsx';
import { useCallback } from 'react';

import { TONE_TEXT_CLASS_NAME } from '@pmodules/App/components/StatusBadge';

import type { StatusTone } from '@pmodules/App/components/StatusBadge';
import type { ReactNode } from 'react';

export type BlockCardProps = {
  /** The section it opens. */
  id: string;
  title: string;
  /** A Font Awesome class, e.g. `fa-solid fa-bolt`. */
  icon: string;
  /** The icon tile's colours: a tint and its text, in light and dark. */
  iconClassName: string;
  /** How many there are; none is not counted — its `state` says so in words. */
  count: ReactNode;
  description: string;
  /** Where it stands, in a line, in its state's colour. */
  state: { label: string; tone: StatusTone };
  onOpen: (id: string) => void;
};

/** One building block of the server, on its overview: what it is for, how many there are, how they stand — and the way in. */
const BlockCard = ({ id, title, icon, iconClassName, count, description, state, onOpen }: BlockCardProps) => {
  const handleClick = useCallback(() => onOpen(id), [id, onOpen]);

  return (
    <button
      type="button"
      className="border-ui-line bg-ui-panel hover:border-primary-300 dark:hover:border-primary-400/40 focus-visible:outline-primary-500 group flex cursor-pointer flex-col gap-3 rounded-xl border p-4 text-left transition-colors duration-150 focus-visible:outline-2"
      onClick={handleClick}
    >
      <span className="flex items-center gap-3">
        <span className={clsx('flex size-9 shrink-0 items-center justify-center rounded-lg text-sm', iconClassName)}>
          <i className={icon} />
        </span>
        <span className="text-ui-fg grow text-[15px] font-semibold">{title}</span>
        {count !== 0 && <span className="text-ui-fg text-xl font-semibold tabular-nums">{count}</span>}
      </span>
      <span className="text-ui-fg-muted text-xs leading-relaxed">{description}</span>
      <span className={clsx('mt-auto flex items-center gap-2 text-xs', TONE_TEXT_CLASS_NAME[state.tone])}>
        <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
        <span className="grow">{state.label}</span>
        <i className="fa-solid fa-arrow-right text-ui-fg-subtle group-hover:text-primary-500 text-[10px]" />
      </span>
    </button>
  );
};

export default BlockCard;
