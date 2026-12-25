import Button from '@plitzi/plitzi-ui/Button';
import { useCallback, useState } from 'react';

import { recordOf, takenNames } from '../../helpers';
import ValueRow from '../ValueRow';

import type { NamedValue } from '../../helpers';

export type ValuesInputProps = {
  value: Record<string, string>;
  /** What is wrong with the values as a whole, and with each by its name. */
  error?: string;
  problems: Readonly<Record<string, string>>;
  onChange: (value: Record<string, string>) => void;
};

/** A name and a value per row, kept as the flat record a credential is — the rows here, a half-typed one included. */
const ValuesInput = ({ value, error, problems, onChange }: ValuesInputProps) => {
  const [rows, setRows] = useState<NamedValue[]>(() => Object.entries(value).map(([name, held]) => [name, held]));
  const taken = takenNames(rows);

  const keep = useCallback(
    (next: NamedValue[]) => {
      setRows(next);
      onChange(recordOf(next));
    },
    [onChange]
  );

  const handleChange = useCallback(
    (index: number, name: string, held: string) => keep(rows.map((row, at) => (at === index ? [name, held] : row))),
    [keep, rows]
  );

  const handleRemove = useCallback((index: number) => keep(rows.filter((_, at) => at !== index)), [keep, rows]);

  const handleAdd = useCallback(() => setRows(previous => [...previous, ['', '']]), []);

  return (
    <div className="flex flex-col gap-2" role="group" aria-label="Values">
      <span className="text-ui-fg text-xs font-medium">Values</span>
      {rows.map(([name, held], index) => (
        <ValueRow
          key={index}
          index={index}
          name={name}
          value={held}
          error={taken.has(index) ? `Another value is named ${name.trim()}` : problems[name]}
          onChange={handleChange}
          onRemove={rows.length > 1 ? handleRemove : undefined}
        />
      ))}
      {error && (
        <span role="alert" className="text-xs text-red-700 dark:text-red-400">
          {error}
        </span>
      )}
      <Button size="xs" intent="secondary" className="self-start" onClick={handleAdd}>
        <Button.Icon icon="fa-solid fa-plus" />
        Add another value
      </Button>
      <span className="text-ui-fg-subtle text-xs">
        Connectors and flows use each value by its name. A value named “token” is {'{{credential.token}}'}.
      </span>
    </div>
  );
};

export default ValuesInput;
