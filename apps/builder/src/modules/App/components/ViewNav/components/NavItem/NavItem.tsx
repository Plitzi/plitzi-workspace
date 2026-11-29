import clsx from 'clsx';
import { useCallback } from 'react';

import type { ReactNode } from 'react';

export type NavItemProps = {
  id: string;
  label: string;
  /** A Font Awesome class, e.g. `fa-solid fa-globe`. */
  icon: string;
  /** Said at the end of the entry: a count, or what in it needs a look. */
  mark?: ReactNode;
  active: boolean;
  onSelect: (id: string) => void;
};

/** One entry of a view's menu: its icon, its name and what it holds, the open one marked. */
const NavItem = ({ id, label, icon, mark, active, onSelect }: NavItemProps) => {
  const handleClick = useCallback(() => onSelect(id), [id, onSelect]);

  return (
    <button
      type="button"
      aria-current={active ? 'page' : undefined}
      className={clsx(
        'focus-visible:outline-primary-500 flex h-8 shrink-0 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-left text-sm transition-colors duration-150 focus-visible:outline-2',
        active
          ? 'bg-primary-50 text-ui-fg dark:bg-primary-400/15 font-medium'
          : 'text-ui-fg-muted hover:bg-ui-hover hover:text-ui-fg'
      )}
      onClick={handleClick}
    >
      <i
        className={clsx(
          icon,
          'w-4 text-center text-[13px]',
          active ? 'text-primary-600 dark:text-primary-300' : 'text-ui-fg-subtle'
        )}
      />
      <span className="grow truncate">{label}</span>
      {mark !== undefined && <span className="text-ui-fg-subtle shrink-0 text-xs font-normal">{mark}</span>}
    </button>
  );
};

export default NavItem;
