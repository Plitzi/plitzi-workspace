import clsx from 'clsx';

import type { LaneTone } from '../../helpers';

export type BranchPillProps = { name: string; tone: LaneTone };

/** A branch's name in the colour of its line, as a version-control tool labels a branch's head. */
const BranchPill = ({ name, tone }: BranchPillProps) => (
  <span
    className={clsx('inline-flex min-w-0 items-center gap-1 rounded px-1.5 py-px text-[11px] leading-4 font-medium', {
      'bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200': tone === 'amber',
      'bg-sky-100 text-sky-900 dark:bg-sky-500/15 dark:text-sky-200': tone === 'sky',
      'bg-rose-100 text-rose-900 dark:bg-rose-500/15 dark:text-rose-200': tone === 'rose',
      'bg-emerald-100 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200': tone === 'emerald'
    })}
  >
    <i className="fa-solid fa-code-branch text-[9px]" aria-hidden />
    <span className="truncate">{name}</span>
  </span>
);

export default BranchPill;
