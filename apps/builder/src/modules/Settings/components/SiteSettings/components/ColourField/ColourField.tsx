import Input from '@plitzi/plitzi-ui/Input';
import { useCallback, useId } from 'react';

import { pickerValueOf } from './helpers';

import type { ChangeEvent } from 'react';

export type ColourFieldProps = {
  name: string;
  /** Which scheme's colour this is, said above it: Light, Dark. */
  label: string;
  value: string;
  onChange: (value: string) => void;
};

/**
 * One scheme's colour: its name above, a swatch that opens the system's colour picker, and the colour as CSS writes
 * it, to type or paste. Empty, the swatch is a chequer and the field says nothing is set — never an example that reads
 * as a value.
 */
const ColourField = ({ name, label, value, onChange }: ColourFieldProps) => {
  const id = useId();
  const handlePick = useCallback((event: ChangeEvent<HTMLInputElement>) => onChange(event.target.value), [onChange]);

  return (
    <div className="flex min-w-0 grow basis-0 flex-col gap-1">
      <label htmlFor={id} className="text-ui-fg-subtle text-[11px] font-medium">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <span className="border-ui-line-strong relative size-8 shrink-0 overflow-hidden rounded-md border bg-[repeating-conic-gradient(var(--color-ui-hover)_0_25%,transparent_0_50%)] bg-size-[8px_8px]">
          {value !== '' && <span aria-hidden="true" className="absolute inset-0" style={{ background: value }} />}
          <input
            type="color"
            aria-label={`Choose the ${label.toLowerCase()} colour`}
            value={pickerValueOf(value)}
            onChange={handlePick}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </span>
        <Input size="sm" id={id} name={name} placeholder="Not set" value={value} onChange={onChange} />
      </div>
    </div>
  );
};

export default ColourField;
