import clsx from 'clsx';
import { useCallback } from 'react';

import { agoShort } from '../../../../helpers';

export type ForYouRowProps = {
  id: string;
  icon: string;
  /** What it is, in a line: the element a thread is on, the version a review is of. */
  title: string;
  /** Who said what last, or who asked. */
  said?: string;
  at: number;
  onOpen: (id: string) => void;
};

/** One thing waiting on the reader: a thread or a review, opened where it is. */
const ForYouRow = ({ id, icon, title, said, at, onOpen }: ForYouRowProps) => {
  const handleClick = useCallback(() => onOpen(id), [id, onOpen]);

  return (
    <li>
      <button
        type="button"
        className="hover:bg-ui-hover flex w-full cursor-pointer items-start gap-2 px-3 py-2 text-left transition-colors"
        onClick={handleClick}
      >
        <i
          className={clsx(icon, 'text-primary-600 dark:text-primary-300 mt-0.5 w-3.5 text-center text-[11px]')}
          aria-hidden
        />
        <span className="flex min-w-0 grow flex-col gap-0.5">
          <span className="text-ui-fg truncate font-medium">{title}</span>
          {said && <span className="text-ui-fg-muted line-clamp-2">{said}</span>}
        </span>
        <span className="text-ui-fg-subtle shrink-0 text-[10px]">{agoShort(at)}</span>
      </button>
    </li>
  );
};

export default ForYouRow;
