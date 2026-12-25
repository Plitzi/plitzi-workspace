import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import { useCallback, useState } from 'react';

import type { ConnectorManifestDraft } from '@plitzi/sdk-shared';
import type { SyntheticEvent } from 'react';

export type AddFieldProps = {
  taken: NonNullable<ConnectorManifestDraft['fields']>;
  onAdd: (name: string) => void;
};

/** A field no record read had: one the CMS leaves out while it is empty. */
const AddField = ({ taken, onAdd }: AddFieldProps) => {
  const [name, setName] = useState('');
  const field = name.trim();

  const handleSubmit = useCallback(
    (event: SyntheticEvent) => {
      event.preventDefault();
      onAdd(field);
      setName('');
    },
    [field, onAdd]
  );

  return (
    <form className="flex items-end gap-2" aria-label="Add a field" onSubmit={handleSubmit}>
      <Input value={name} label="Another field, by its name" placeholder="summary" size="xs" onChange={setName} />
      <Button type="submit" size="xs" intent="secondary" disabled={field === '' || Object.hasOwn(taken, field)}>
        Add
      </Button>
    </form>
  );
};

export default AddField;
