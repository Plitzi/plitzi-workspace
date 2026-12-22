import clsx from 'clsx';

import { authorLabel, formatClock, formatTime, MUTED } from '../../helpers';

import type { InheritedChanges } from '@plitzi/sdk-shared/history';

export type BranchBroughtProps = { inherits: InheritedChanges };

/**
 * What a merge brought from its branch, under the merge: each change as it was made there, by whoever made it — the
 * branch's history went with it, and the draft's says who did what of the merge. Folded: the merge's own lines say what
 * the draft got.
 */
const BranchBrought = ({ inherits }: BranchBroughtProps) => {
  const count = inherits.changes.length + inherits.more;

  return (
    <details className="text-[11px]">
      <summary className={clsx('cursor-pointer', MUTED)}>
        {`From the branch ${inherits.branch}: ${String(count)} change${count === 1 ? '' : 's'}`}
      </summary>
      <ul className="mt-1 flex flex-col gap-0.5">
        {inherits.more > 0 && (
          <li
            className={MUTED}
          >{`${String(inherits.more)} earlier ${inherits.more === 1 ? 'change was' : 'changes were'} not kept`}</li>
        )}
        {inherits.changes.map(change => (
          <li key={change.seq} className="flex gap-2">
            <span className={clsx('w-10 shrink-0 font-mono', MUTED)} title={formatTime(change.at)}>
              {formatClock(change.at)}
            </span>
            <span className="min-w-0 grow">
              <span className="font-medium">{authorLabel(change)}</span>
              {`: ${change.summary.split('\n')[0]}`}
              {change.reason && <span className={MUTED}>{` — “${change.reason}”`}</span>}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
};

export default BranchBrought;
