import clsx from 'clsx';
import { useCallback } from 'react';

import type { ReactNode } from 'react';

const ENTRY =
  'focus-visible:outline-primary-500 flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-sm transition-colors duration-150 focus-visible:outline-2';

type AsideEntryProps = { name: string; active: boolean; onSelect: (name: string) => void };

const AsideEntry = ({ name, active, onSelect }: AsideEntryProps) => {
  const handleClick = useCallback(() => onSelect(name), [name, onSelect]);

  return (
    <li>
      <button
        type="button"
        aria-current={active ? 'true' : undefined}
        className={clsx(
          ENTRY,
          active
            ? 'bg-primary-50 text-ui-fg dark:bg-primary-400/15 font-medium'
            : 'text-ui-fg-muted hover:bg-ui-hover hover:text-ui-fg'
        )}
        onClick={handleClick}
      >
        <span className="truncate">{name}</span>
      </button>
    </li>
  );
};

export type SkillsAsideProps = {
  /** The space's skills, by name. */
  names: string[];
  /** The one open; none while a new one is written. */
  current: string;
  onSelect: (name: string) => void;
  onNew: () => void;
  children: ReactNode;
};

/** The space's skills beside the one being written, to go from one to another; on a narrow view, Back leads to them. */
const SkillsAside = ({ names, current, onSelect, onNew, children }: SkillsAsideProps) => (
  <div className="@container flex min-h-0 min-w-0">
    <nav
      aria-label="Your skills"
      className="border-ui-line hidden w-56 shrink-0 flex-col gap-2 overflow-y-auto border-r px-3 py-8 @4xl:flex"
    >
      <span className="text-ui-fg-subtle px-2.5 text-[11px] font-semibold tracking-wider uppercase">Your skills</span>
      {names.length > 0 && (
        <ul className="flex flex-col gap-0.5">
          {names.map(name => (
            <AsideEntry key={name} name={name} active={name === current} onSelect={onSelect} />
          ))}
        </ul>
      )}
      {names.length === 0 && <p className="text-ui-fg-subtle px-2.5 text-xs">None yet: this is the first.</p>}
      <button
        type="button"
        className={clsx(ENTRY, 'text-primary-600 dark:text-primary-300 hover:bg-ui-hover')}
        onClick={onNew}
      >
        <i className="fa-solid fa-plus text-xs" aria-hidden />
        New skill
      </button>
    </nav>
    {children}
  </div>
);

export default SkillsAside;
