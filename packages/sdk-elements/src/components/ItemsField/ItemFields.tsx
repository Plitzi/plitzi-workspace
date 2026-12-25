import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import Input from '@plitzi/plitzi-ui/Input';
import TextArea from '@plitzi/plitzi-ui/TextArea';
import { useCallback, useMemo } from 'react';

import { isRecord } from '@plitzi/sdk-shared/helpers';

import type { ItemField, ItemRecord } from './items';
import type { ChangeEvent } from 'react';

const textOf = (value: unknown): string => (typeof value === 'string' || typeof value === 'number' ? `${value}` : '');

type FieldProps = { field: ItemField; value: unknown; onChange: (name: string, value: unknown) => void };

const Field = ({ field: { name, label, kind }, value, onChange }: FieldProps) => {
  const handleText = useCallback((next: string) => onChange(name, next), [name, onChange]);

  const handleNumber = useCallback(
    (next: string) => {
      const number = Number(next);
      if (next.trim() !== '' && !Number.isNaN(number)) {
        onChange(name, number);
      }
    },
    [name, onChange]
  );

  const handleChecked = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => onChange(name, event.target.checked),
    [name, onChange]
  );

  switch (kind) {
    case 'long':
      return <TextArea label={label} size="xs" rows={3} value={textOf(value)} onChange={handleText} />;

    case 'number':
      return <Input label={label} size="xs" type="number" value={textOf(value)} onChange={handleNumber} />;

    case 'switch':
      return <Checkbox label={label} size="xs" checked={value === true} onChange={handleChecked} />;

    case 'text':
      return <Input label={label} size="xs" value={textOf(value)} onChange={handleText} />;

    case 'other':
    default:
      return (
        <p className="text-ui-fg-subtle m-0 text-xs">
          <span className="text-ui-fg font-medium">{label}</span> holds more than one value: an agent or the project’s
          code changes it.
        </p>
      );
  }
};

export type ItemFieldsProps = {
  item: unknown;
  index: number;
  fields: ItemField[];
  onChange: (index: number, item: unknown) => void;
};

/** One item's own fields: a record's, or the plain value it is. */
const ItemFields = ({ item, index, fields, onChange }: ItemFieldsProps) => {
  const record = useMemo<ItemRecord>(() => (isRecord(item) ? item : { value: item }), [item]);
  const shown = useMemo<ItemField[]>(
    () =>
      isRecord(item)
        ? fields
        : [{ name: 'value', label: 'Text', kind: typeof item === 'string' || item === undefined ? 'text' : 'other' }],
    [item, fields]
  );

  const handleChange = useCallback(
    (name: string, value: unknown) => onChange(index, isRecord(item) ? { ...item, [name]: value } : value),
    [index, item, onChange]
  );

  return shown.map(field => (
    <Field key={field.name} field={field} value={record[field.name]} onChange={handleChange} />
  ));
};

export default ItemFields;
