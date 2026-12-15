import Select from '@plitzi/plitzi-ui/Select';
import { useCallback, useId } from 'react';

export type ChoiceFieldProps = {
  name: string;
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (name: string, value: string) => void;
};

/** One value of what is selected, picked among those it may be: named as `InspectorField` names its own. */
const ChoiceField = ({ name, label, value, options, onChange }: ChoiceFieldProps) => {
  const handleChange = useCallback((next: string) => onChange(name, next), [name, onChange]);
  const id = useId();

  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <label htmlFor={id} className="text-ui-fg-subtle truncate text-[11px] leading-4">
        {label}
      </label>
      <Select id={id} size="xs" value={value} onChange={handleChange}>
        {options.map(option => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
    </div>
  );
};

export default ChoiceField;
