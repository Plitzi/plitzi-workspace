import clsx from 'clsx';

import { BRANCH_STEPS, stepStateOf } from '../../../../helpers';

import type { BranchStep } from '../../../../helpers';

export type BranchStepsProps = { step: BranchStep };

/**
 * A branch's way to the draft, drawn: its changes, their review, the approval, the merge — the steps done ticked, the
 * one it is at marked, the rest to come; changes asked in review said on the review's step.
 */
const BranchSteps = ({ step }: BranchStepsProps) => (
  <ol className="@container/steps flex items-center gap-1" aria-label="Progress of the branch">
    {BRANCH_STEPS.map((each, index) => {
      const state = stepStateOf(each.id, step);

      return (
        // Every step but the last stretches with the line after it: the last ends the row, Merged at its right edge.
        <li
          key={each.id}
          className={clsx('flex min-w-0 items-center gap-0.5', { grow: index < BRANCH_STEPS.length - 1 })}
        >
          <span
            aria-current={state === 'current' ? 'step' : undefined}
            className={clsx(
              // 4 px a side, and on a narrow row (a 320-px panel) a step still to come drops its circle — done and current
              // keep theirs: the four fit it whole, where they ran past its edge; a longer state ("Changes requested") is
              // cut short rather than past the edge.
              'flex min-w-0 items-center gap-1 rounded-full px-1 py-0.5 text-[11px] font-medium whitespace-nowrap',
              {
                'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300': state === 'done',
                'bg-primary-100 text-primary-700 dark:bg-primary-400/15 dark:text-primary-300': state === 'current',
                'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300': state === 'asked',
                'bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300': state === 'rejected',
                'text-ui-fg-subtle': state === 'todo'
              }
            )}
          >
            <i
              className={clsx('text-[9px]', {
                'fa-solid fa-check': state === 'done',
                'fa-solid fa-circle-dot': state === 'current',
                'fa-solid fa-rotate-left': state === 'asked',
                'fa-solid fa-xmark': state === 'rejected',
                'fa-regular fa-circle @max-[320px]/steps:hidden': state === 'todo'
              })}
              aria-hidden
            />
            <span className="truncate">
              {state === 'asked' ? 'Changes requested' : state === 'rejected' ? 'Rejected' : each.label}
            </span>
          </span>
          {index < BRANCH_STEPS.length - 1 && <span className="bg-ui-line h-px min-w-1 grow" aria-hidden />}
        </li>
      );
    })}
  </ol>
);

export default BranchSteps;
