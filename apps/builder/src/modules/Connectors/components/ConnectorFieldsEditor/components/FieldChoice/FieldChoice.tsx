import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import { useCallback } from 'react';

import type { ConnectorSampleField } from '@plitzi/sdk-shared';
import type { ChangeEvent } from 'react';

export type FieldChoiceProps = {
  field: ConnectorSampleField;
  chosen: boolean;
  onToggle: (field: ConnectorSampleField, chosen: boolean) => void;
};

/** One field of a record, with a value of its own beside it: what tells `ref` from `slug` better than a name. */
const FieldChoice = ({ field, chosen, onToggle }: FieldChoiceProps) => {
  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => onToggle(field, event.target.checked),
    [field, onToggle]
  );

  return (
    <div className="grid grid-cols-[minmax(0,14rem)_minmax(0,1fr)] items-center gap-3">
      <Checkbox
        size="xs"
        id={`connector-field-${field.name}`}
        label={field.name}
        checked={chosen}
        onChange={handleChange}
      />
      {field.sample !== '' && (
        <span className="text-ui-fg-subtle truncate text-xs" title={field.sample}>
          {field.sample}
        </span>
      )}
    </div>
  );
};

export default FieldChoice;
