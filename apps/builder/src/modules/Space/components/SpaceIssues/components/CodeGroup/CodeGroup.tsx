import clsx from 'clsx';
import { useCallback, useState } from 'react';

import { MUTED } from '../../helpers';

import type { ReactNode } from 'react';

export type CodeGroupProps = {
  code: string;
  /** What is wrong, in a line: the code's plain words, or its name read as one. */
  title: string;
  /** How many entries it holds. */
  count: number;
  /** Said beside the count when folded — what taking it saves. */
  aside?: string;
  /** The icon of the list it is in, in its colour. */
  icon: string;
  tone: string;
  /** Unfolded from the start: a list with a single code has nothing to choose between. */
  defaultOpen?: boolean;
  children: ReactNode;
};

/**
 * The entries of one code, folded to a line — its name, how many, what they save — so a long list reads as the few
 * kinds of thing it is.
 */
const CodeGroup = ({ code, title, count, aside, icon, tone, defaultOpen = false, children }: CodeGroupProps) => {
  const [open, setOpen] = useState(defaultOpen);

  const handleToggle = useCallback(() => setOpen(value => !value), []);

  return (
    <li className="border-ui-line rounded-md border">
      <button
        type="button"
        className="hover:bg-ui-hover flex w-full items-center gap-2 rounded-md px-3 py-2 text-left"
        aria-expanded={open}
        onClick={handleToggle}
      >
        <i className={clsx('fa-solid w-3 text-[10px]', MUTED, open ? 'fa-chevron-down' : 'fa-chevron-right')} />
        <i className={clsx('fa-solid text-xs', icon, tone)} />
        <span className="text-ui-fg min-w-0 flex-1 truncate text-xs font-medium" title={code}>
          {title}
        </span>
        {aside && <span className={clsx('shrink-0 text-[11px]', MUTED)}>{aside}</span>}
        <span className="bg-ui-raised text-ui-fg-muted shrink-0 rounded-full px-1.5 text-[11px] font-medium tabular-nums">
          {count}
        </span>
      </button>
      {open && <div className="border-ui-line flex flex-col gap-1 border-t px-3 pt-2 pb-1">{children}</div>}
    </li>
  );
};

export default CodeGroup;
