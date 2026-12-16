import clsx from 'clsx';

import type { LaneTone } from '../../helpers';

export type BranchPillProps = {
  name: string;
  tone: LaneTone;
  /** What it is, in its icon: a branch, unless said — a snapshot set against the draft is no branch. */
  icon?: string;
};

/** A branch's name in the colour of its line, as a version-control tool labels a branch's head. */
const BranchPill = ({ name, tone, icon = 'fa-solid fa-code-branch' }: BranchPillProps) => (
  <span
    title={name}
    className={clsx(
      // Shrinks with its row, never past it into what the row says beside it — the words after it give way four times
      // as fast (shrink-[4] there): the branch's name is what the row is read by. Never a factor below 1: an item left
      // alone to shrink with 0.25 is given a quarter of the room missing, and the row overflowed by the rest.
      'inline-flex max-w-40 min-w-0 shrink items-center gap-1 rounded px-1.5 py-px text-[11px] leading-4 font-medium',
      {
        'bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200': tone === 'amber',
        'bg-sky-100 text-sky-900 dark:bg-sky-500/15 dark:text-sky-200': tone === 'sky',
        'bg-rose-100 text-rose-900 dark:bg-rose-500/15 dark:text-rose-200': tone === 'rose',
        'bg-emerald-100 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200': tone === 'emerald',
        'bg-lime-100 text-lime-900 dark:bg-lime-500/15 dark:text-lime-200': tone === 'lime',
        'bg-slate-200 text-slate-800 dark:bg-slate-500/20 dark:text-slate-200': tone === 'slate'
      }
    )}
  >
    <i className={`${icon} text-[9px]`} aria-hidden />
    <span className="truncate">{name}</span>
  </span>
);

export default BranchPill;
