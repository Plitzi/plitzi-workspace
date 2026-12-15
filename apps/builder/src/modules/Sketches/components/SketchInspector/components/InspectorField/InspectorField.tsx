import Input from '@plitzi/plitzi-ui/Input';
import TextArea from '@plitzi/plitzi-ui/TextArea';
import { useCallback, useId } from 'react';

export type InspectorFieldProps = {
  name: string;
  label: string;
  value: string | number;
  kind?: 'text' | 'number' | 'textarea';
  placeholder?: string;
  /** A `<datalist>` of what it may say: the space's tokens for a colour. */
  list?: string;
  onChange: (name: string, value: string) => void;
  /** The field is left: what was typed in it is one step of undo. */
  onDone: () => void;
};

/** One value of what is selected, as the inspector edits it: its name a small line over it, so several share a row. */
const InspectorField = ({
  name,
  label,
  value,
  kind = 'text',
  placeholder,
  list,
  onChange,
  onDone
}: InspectorFieldProps) => {
  const handleChange = useCallback((next: string) => onChange(name, next), [name, onChange]);
  const id = useId();

  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <label htmlFor={id} className="text-ui-fg-subtle truncate text-[11px] leading-4">
        {label}
      </label>
      {kind === 'textarea' && (
        <TextArea
          id={id}
          size="xs"
          rows={2}
          value={String(value)}
          placeholder={placeholder}
          onChange={handleChange}
          onBlur={onDone}
        />
      )}
      {kind !== 'textarea' && (
        <Input
          id={id}
          size="xs"
          type={kind}
          value={value}
          placeholder={placeholder}
          list={list}
          onChange={handleChange}
          onBlur={onDone}
        />
      )}
    </div>
  );
};

export default InspectorField;
