import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import { useCallback } from 'react';

import { ageAgo } from '@pmodules/App/helpers/age';
import { formatBytes } from '@pmodules/App/helpers/bytes';

import type { SpaceStorageItem } from '@plitzi/sdk-shared';

export type StorageItemRowProps = {
  item: SpaceStorageItem;
  /** What its files weigh, those it shares included. */
  weight: number;
  /** Whether some of them are also another item's. */
  shared: boolean;
  checked: boolean;
  /** Whether this person may remove anything. */
  editable: boolean;
  onToggle: (id: string) => void;
};

/** One thing the storage keeps files for: one to choose, or held — with no box to tick, and why. */
const StorageItemRow = ({ item, weight, shared, checked, editable, onToggle }: StorageItemRowProps) => {
  const { id, label, detail, at, heldBy } = item;
  const handleToggle = useCallback(() => onToggle(id), [id, onToggle]);
  const said = [detail, at === null ? '' : ageAgo(at * 1000)].filter(part => part !== '').join(' · ');

  const named = (
    <span className="flex min-w-0 flex-col">
      <span className="text-ui-fg truncate text-sm font-medium">{label}</span>
      {said && <span className="text-ui-fg-subtle truncate text-xs font-normal">{said}</span>}
    </span>
  );

  return (
    <li className="flex items-center gap-4 px-5 py-2.5">
      <div className="min-w-0 grow">
        {editable && heldBy === null && (
          <Checkbox
            size="xs"
            value={id}
            checked={checked}
            label={<span className="ml-1 flex min-w-0">{named}</span>}
            onChange={handleToggle}
          />
        )}
        {(!editable || heldBy !== null) && named}
        {heldBy && (
          <p className="text-ui-fg-muted text-xs">
            <i className="fa-solid fa-lock mr-1.5 text-[10px]" />
            {heldBy}
          </p>
        )}
      </div>
      <span className="flex shrink-0 flex-col items-end text-xs">
        <span className="text-ui-fg tabular-nums">{weight === 0 ? 'No server code' : formatBytes(weight, 1)}</span>
        {shared && <span className="text-ui-fg-subtle">partly shared</span>}
      </span>
    </li>
  );
};

export default StorageItemRow;
