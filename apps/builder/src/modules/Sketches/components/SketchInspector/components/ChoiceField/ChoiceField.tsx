import Select from '@plitzi/plitzi-ui/Select';
import { useCallback } from 'react';

export type ChoiceFieldProps = {
  name: string;
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (name: string, value: string) => void;
};

/** One value of what is selected, picked among those it may be. */
const ChoiceField = ({ name, label, value, options, onChange }: ChoiceFieldProps) => {
  const handleChange = useCallback((next: string) => onChange(name, next), [name, onChange]);

  return (
    <Select size="xs" label={label} value={value} onChange={handleChange}>
      {options.map(option => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </Select>
  );
};

export default ChoiceField;
