import clsx from 'clsx';
import { useCallback, useId, useState } from 'react';

import type { ReactNode } from 'react';

export type DisclosureProps = {
  label: ReactNode;
  /** What is set inside while it is folded — so nobody opens it only to see. */
  summary?: ReactNode;
  defaultOpen?: boolean;
  /** For a narrow panel: the panel's own inset and its size of words. */
  dense?: boolean;
  className?: string;
  children: ReactNode;
};

/**
 * What few need, folded under a row that says what is inside and how it is set now: one click opens it, and what it
 * holds is the same rows as around it.
 */
const Disclosure = ({ label, summary, defaultOpen = false, dense = false, className, children }: DisclosureProps) => {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();
  const handleToggle = useCallback(() => setOpen(state => !state), []);

  return (
    <div className={clsx('flex flex-col', className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={bodyId}
        className={clsx(
          'hover:bg-ui-hover focus-visible:outline-primary-500 flex w-full cursor-pointer items-center text-left focus-visible:outline-2 focus-visible:-outline-offset-2',
          dense ? 'gap-2 px-3 py-2' : 'gap-3 px-5 py-3.5'
        )}
        onClick={handleToggle}
      >
        <i
          className={clsx(
            'fa-solid fa-chevron-right text-ui-fg-subtle w-3 text-[10px] transition-transform duration-150',
            open && 'rotate-90'
          )}
        />
        <span className={clsx('text-ui-fg grow font-medium', dense ? 'text-xs' : 'text-sm')}>{label}</span>
        {summary && !open && <span className="text-ui-fg-subtle truncate text-xs">{summary}</span>}
      </button>
      {open && (
        <div id={bodyId} className="border-ui-line divide-ui-line flex flex-col divide-y border-t">
          {children}
        </div>
      )}
    </div>
  );
};

export default Disclosure;
