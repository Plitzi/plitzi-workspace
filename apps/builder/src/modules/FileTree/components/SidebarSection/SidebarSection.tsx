import Button from '@plitzi/plitzi-ui/Button';
import clsx from 'clsx';
import { useCallback, useState } from 'react';

import type { ReactNode } from 'react';

export type SidebarSectionProps = {
  title: string;
  /** How many there are, beside the title — none for a section that is not a list. Shown folded too. */
  count?: number;
  /** What its one button does, in words: its tooltip and its accessible name. */
  actionTitle?: string;
  onAction?: () => void;
  /** Its title folds it and unfolds it: a long list gets out of the way of the ones under it. */
  collapsible?: boolean;
  children: ReactNode;
};

/** One part of the sidebar: its title and how many it holds, the button that adds one, and the list. */
const SidebarSection = ({
  title,
  count,
  actionTitle,
  onAction,
  collapsible = false,
  children
}: SidebarSectionProps) => {
  const [open, setOpen] = useState(true);

  const handleToggle = useCallback(() => setOpen(current => !current), []);

  const heading = (
    <span className="text-ui-fg-subtle flex items-center gap-1.5 text-[11px] font-semibold tracking-wide uppercase">
      {collapsible && (
        <i
          className={clsx('fa-solid fa-chevron-right w-2.5 text-[9px] transition-transform', { 'rotate-90': open })}
          aria-hidden="true"
        />
      )}
      {title}
      {count !== undefined && (
        <span className="bg-ui-raised text-ui-fg-muted rounded-full px-1.5 text-[11px] font-medium">{count}</span>
      )}
    </span>
  );

  return (
    <section className="flex flex-col gap-1.5" aria-label={title}>
      <div className="flex h-6 items-center justify-between px-1">
        {collapsible && (
          <button
            type="button"
            className="hover:text-ui-fg -mx-1 rounded-md px-1 py-0.5"
            aria-expanded={open}
            title={open ? `Fold ${title.toLowerCase()}` : `Show ${title.toLowerCase()}`}
            onClick={handleToggle}
          >
            {heading}
          </button>
        )}
        {!collapsible && heading}
        {onAction && (
          <Button size="xs" intent="secondary" title={actionTitle} aria-label={actionTitle} onClick={onAction}>
            <i className="fa-solid fa-plus" />
          </Button>
        )}
      </div>
      {open && children}
    </section>
  );
};

export default SidebarSection;
