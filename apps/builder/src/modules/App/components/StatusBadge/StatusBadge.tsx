import clsx from 'clsx';

import { TONE_BADGE_CLASS_NAME } from './helpers';

import type { ReactNode } from 'react';

/** `success` works; `caution` asks for a look, calm; `danger` broke; `info` is under way or about to; `neutral` idle. */
export type StatusTone = 'success' | 'caution' | 'danger' | 'info' | 'neutral';

export type StatusBadgeProps = {
  tone: StatusTone;
  children: ReactNode;
  className?: string;
};

/** A state worth seeing without opening it — the same pill wherever a list says how its rows are. */
const StatusBadge = ({ tone, children, className }: StatusBadgeProps) => (
  <span
    className={clsx(
      'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
      TONE_BADGE_CLASS_NAME[tone],
      className
    )}
  >
    <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
    {children}
  </span>
);

export default StatusBadge;
