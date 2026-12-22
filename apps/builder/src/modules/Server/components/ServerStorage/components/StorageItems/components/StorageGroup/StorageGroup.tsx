import Button from '@plitzi/plitzi-ui/Button';
import { useCallback, useState } from 'react';

import SettingGroup from '@pmodules/App/components/SettingGroup';

import { weightOf } from '../../../../helpers';
import StorageItemRow from '../StorageItemRow';

import type { SpaceStorageItem, SpaceStorageItems } from '@plitzi/sdk-shared';

export type StorageGroupProps = {
  title: string;
  items: SpaceStorageItem[];
  files: SpaceStorageItems['files'];
  going: ReadonlySet<string>;
  editable: boolean;
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
};

/** How many are listed before the rest are asked for. */
const SHOWN = 8;

/** What the storage keeps of one kind — versions, deploys —, the newest first. */
const StorageGroup = ({ title, items, files, going, editable, onToggle, onRemove }: StorageGroupProps) => {
  const [open, setOpen] = useState(false);
  const shown = open ? items : items.slice(0, SHOWN);

  const handleShowAll = useCallback(() => setOpen(true), []);

  return (
    <SettingGroup title={title}>
      <ul className="divide-ui-line flex flex-col divide-y" aria-label={title}>
        {shown.map(item => (
          <StorageItemRow
            key={item.id}
            item={item}
            weight={weightOf(item.id, files)}
            shared={files.some(file => file.items.length > 1 && file.items.includes(item.id))}
            checked={going.has(item.id)}
            editable={editable}
            onToggle={onToggle}
            onRemove={onRemove}
          />
        ))}
      </ul>
      {shown.length < items.length && (
        <div className="px-5 py-2">
          <Button size="xs" intent="secondary" onClick={handleShowAll}>
            {`Show all ${String(items.length)}`}
          </Button>
        </div>
      )}
    </SettingGroup>
  );
};

export default StorageGroup;
