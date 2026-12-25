import Input from '@plitzi/plitzi-ui/Input';
import { useCallback, useState } from 'react';

import RowAction from '@pmodules/App/components/RowAction';

export type ValueRowProps = {
  index: number;
  name: string;
  value: string;
  error?: string;
  onChange: (index: number, name: string, value: string) => void;
  /** Left out where it is the only one: a credential holds one value at least. */
  onRemove?: (index: number) => void;
};

/** One value of an open credential by the name it is read by: kept as it is typed, unseen until asked to show it. */
const ValueRow = ({ index, name, value, error, onChange, onRemove }: ValueRowProps) => {
  const [shown, setShown] = useState(false);
  const handleName = useCallback((next: string) => onChange(index, next, value), [index, onChange, value]);
  const handleValue = useCallback((next: string) => onChange(index, name, next), [index, name, onChange]);
  const handleToggle = useCallback(() => setShown(state => !state), []);
  const handleRemove = useCallback(() => onRemove?.(index), [index, onRemove]);

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <div className="min-w-0 grow basis-0">
          <Input
            size="xs"
            aria-label="Name of the value"
            placeholder="Name, such as token"
            autoComplete="off"
            value={name}
            onChange={handleName}
          />
        </div>
        <div className="min-w-0 grow basis-0">
          <Input
            size="xs"
            aria-label={name ? `Value of ${name}` : 'Value'}
            placeholder="Value"
            autoComplete="new-password"
            type={shown ? 'text' : 'password'}
            value={value}
            onChange={handleValue}
          />
        </div>
        <RowAction
          icon={shown ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye'}
          title={shown ? 'Hide the value' : 'Show the value'}
          onClick={handleToggle}
        />
        {onRemove && (
          <RowAction danger icon="fa-regular fa-trash-can" title="Remove the value" onClick={handleRemove} />
        )}
      </div>
      {error && (
        <span role="alert" className="text-xs text-red-700 dark:text-red-400">
          {error}
        </span>
      )}
    </div>
  );
};

export default ValueRow;
