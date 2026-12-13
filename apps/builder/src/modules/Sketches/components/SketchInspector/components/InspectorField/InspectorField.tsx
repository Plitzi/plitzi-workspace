import Input from '@plitzi/plitzi-ui/Input';
import TextArea from '@plitzi/plitzi-ui/TextArea';
import { useCallback } from 'react';

export type InspectorFieldProps = {
  name: string;
  label: string;
  value: string | number;
  kind?: 'text' | 'number' | 'textarea';
  placeholder?: string;
  onChange: (name: string, value: string) => void;
  /** The field is left: what was typed in it is one step of undo. */
  onDone: () => void;
};

/** One value of what is selected, as the inspector edits it. */
const InspectorField = ({ name, label, value, kind = 'text', placeholder, onChange, onDone }: InspectorFieldProps) => {
  const handleChange = useCallback((next: string) => onChange(name, next), [name, onChange]);

  if (kind === 'textarea') {
    return (
      <TextArea
        size="xs"
        label={label}
        rows={3}
        value={String(value)}
        placeholder={placeholder}
        onChange={handleChange}
        onBlur={onDone}
      />
    );
  }

  return (
    <Input
      size="xs"
      type={kind}
      label={label}
      value={value}
      placeholder={placeholder}
      onChange={handleChange}
      onBlur={onDone}
    />
  );
};

export default InspectorField;
