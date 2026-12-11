import { useCallback } from 'react';

import { formatTime, snapshotLabel } from '../../helpers';
import useRollbackDraft from '../../hooks/useRollbackDraft';

import type { TSnapshotMarker } from '@plitzi/sdk-shared/network';

export type SnapshotMarkerProps = { snapshot: TSnapshotMarker };

/**
 * Where a published revision falls on the timeline: what sits below it is what it includes — and the way to roll the
 * draft back to it, a snapshot being a point the draft can always return to.
 */
const SnapshotMarker = ({ snapshot }: SnapshotMarkerProps) => {
  const rollback = useRollbackDraft();
  const label = snapshotLabel(snapshot);

  const handleRollback = useCallback(
    () => void rollback({ environment: snapshot.environment, revision: snapshot.revision, label }),
    [label, rollback, snapshot.environment, snapshot.revision]
  );

  return (
    <li
      className="text-primary-700 dark:text-primary-300 flex items-center gap-2 px-3 py-1.5 text-[11px]"
      title={formatTime(snapshot.publishedAt)}
    >
      <span className="bg-primary-200 dark:bg-primary-400/40 h-px w-3 shrink-0" />
      <i className="fa-solid fa-camera shrink-0" />
      <span className="truncate">{label}</span>
      <span className="bg-primary-200 dark:bg-primary-400/40 h-px grow" />
      <button
        type="button"
        className="hover:text-primary-900 dark:hover:text-primary-100 shrink-0 cursor-pointer opacity-70 hover:underline"
        title="Roll the draft back to this snapshot"
        onClick={handleRollback}
      >
        Roll back to this
      </button>
    </li>
  );
};

export default SnapshotMarker;
