import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';
import { useCallback } from 'react';

import ItemsField from '../../../components/ItemsField';
import useSettingsUpdate from '../../useSettingsUpdate';

type SettingsProps = {
  subType?: 'ul' | 'ol';
  source?: 'none' | 'controlled';
  itemKey?: string;
  label?: string;
  items?: unknown[];
  /** The attributes a binding fills, each with the source it reads: the builder's (`ElementSettings`). */
  boundAttributes?: Record<string, string>;
  onUpdate?: (key: string, value: string | boolean | number | unknown[]) => void;
};

const NO_ITEMS: unknown[] = [];

const Settings = ({
  subType = 'ul',
  source = 'none',
  itemKey = '',
  label = '',
  items = NO_ITEMS,
  boundAttributes,
  onUpdate
}: SettingsProps) => {
  const update = useSettingsUpdate(onUpdate);

  const handleItems = useCallback((next: unknown[]) => onUpdate?.('items', next), [onUpdate]);

  return (
    <div className="flex flex-col gap-4 py-2">
      <Select label="What it holds" value={source} onChange={update.text('source')} size="xs">
        <option value="none">Elements placed one by one</option>
        <option value="controlled">One row, repeated for each item</option>
      </Select>
      {source === 'controlled' && (
        <ItemsField
          items={Array.isArray(items) ? items : NO_ITEMS}
          itemKey={itemKey}
          boundTo={boundAttributes?.items}
          onChange={handleItems}
        />
      )}
      {source === 'controlled' && (
        <Input
          label="Row key"
          size="xs"
          placeholder="id"
          value={itemKey}
          title="The field of each item that names it, so a row stays with its item when the list is filtered."
          onChange={update.text('itemKey')}
        />
      )}
      <Select label="List type" value={subType} onChange={update.text('subType')} size="xs">
        <option value="ul">Unordered</option>
        <option value="ol">Ordered</option>
      </Select>
      <Input
        value={label}
        label="List name"
        placeholder="e.g. Kinds of capsule, Search results"
        onChange={update.text('label')}
        size="xs"
      />
    </div>
  );
};

export default Settings;
