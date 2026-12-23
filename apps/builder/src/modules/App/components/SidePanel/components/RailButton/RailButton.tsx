import clsx from 'clsx';
import { useCallback } from 'react';

import type { RailEntry } from '../../helpers';
import type { MouseEvent } from 'react';

export type RailButtonProps = RailEntry & { onToggle: (id: string, beside: boolean) => void };

/** One panel on the rail: its icon over its name, lit while it is open; lower where the window is short, its icon alone where it is narrow. */
const RailButton = ({ id, icon, label, name, active, attention, onToggle }: RailButtonProps) => {
  const handleClick = useCallback((e: MouseEvent) => onToggle(id, e.shiftKey), [id, onToggle]);

  return (
    <button
      type="button"
      title={attention ? `${name} — ${attention}` : name}
      aria-label={name}
      aria-pressed={active}
      className={clsx(
        'flex w-15 shrink-0 cursor-pointer flex-col items-center gap-0.5 rounded-lg py-1.5 transition-colors focus-visible:-outline-offset-2 max-[1440px]:h-9 max-[1440px]:w-9 max-[1440px]:justify-center max-[1440px]:py-0 [@media(max-height:859px)]:py-0.5 max-[1440px]:[@media(max-height:859px)]:h-8',
        active
          ? 'bg-primary-50 text-primary-text dark:bg-primary-400/15'
          : 'text-ui-fg-muted hover:bg-ui-hover hover:text-ui-fg'
      )}
      onClick={handleClick}
    >
      <span className="relative flex h-5 w-8 items-center justify-center text-base [&_svg]:size-4.5!">
        {icon}
        {attention && (
          <span className="ring-ui-panel absolute -top-0.5 right-0.5 size-2 rounded-full bg-amber-500 ring-2" />
        )}
      </span>
      <span className="text-[11px] leading-3.5 font-medium max-[1440px]:hidden">{label}</span>
    </button>
  );
};

export default RailButton;
