import clsx from 'clsx';

import ViewSection from '@pmodules/App/components/ViewSection';
import { formatBytes } from '@pmodules/App/helpers/bytes';

import { PART_LABELS, percentOf, standingOf } from '../../helpers';

import type { SpaceStorage } from '@plitzi/sdk-shared';

export type StorageUseProps = { storage: SpaceStorage };

/** How much of the plan's storage the space uses, and on what. */
const StorageUse = ({ storage }: StorageUseProps) => {
  const { used, included, plan, parts } = storage;
  const percent = Math.min(100, percentOf(storage));
  const standing = standingOf(storage);

  return (
    <ViewSection id="storage-use" title="Space used">
      <div className="flex items-baseline justify-between gap-4">
        <span className="text-ui-fg text-xl font-semibold tabular-nums">
          {formatBytes(used, 1)}
          <span className="text-ui-fg-subtle text-sm font-normal">{` of ${formatBytes(included)}`}</span>
        </span>
        <span className="text-ui-fg-subtle text-xs">{`${plan} plan`}</span>
      </div>
      <div
        role="meter"
        aria-label="Storage used"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="bg-ui-active h-2 overflow-hidden rounded-full"
      >
        <div
          className={clsx('h-full rounded-full', {
            'bg-primary-500': standing === 'fine',
            'bg-amber-500': standing === 'nearly' || standing === 'ending',
            'bg-red-500': standing === 'full' || standing === 'closed'
          })}
          style={{ width: `${String(percent)}%` }}
        />
      </div>
      {parts.length > 0 && (
        <dl className="grid gap-x-8 gap-y-1.5 text-xs @lg:grid-cols-2">
          {parts.map(({ kind, bytes }) => (
            <div key={kind} className="flex justify-between gap-4">
              <dt className="text-ui-fg-muted">{PART_LABELS[kind]}</dt>
              <dd className="text-ui-fg tabular-nums">{formatBytes(bytes, 1)}</dd>
            </div>
          ))}
        </dl>
      )}
      {parts.length === 0 && (
        <p className="text-ui-fg-subtle text-xs">
          Nothing yet. Functions, a runtime and data are stored here when you save them.
        </p>
      )}
    </ViewSection>
  );
};

export default StorageUse;
