import Select from '@plitzi/plitzi-ui/Select';
import { useCallback, useId } from 'react';

import { hexOf, paintChoicesOf, paintSwatchOf } from '../../../../helpers/lookFields';

import type { ChangeEvent } from 'react';

export type ColorFieldProps = {
  name: string;
  label: string;
  /** A token of the space by its name, a value picked by hand, or none: the default. */
  value: string | undefined;
  colors: Readonly<Record<string, string>>;
  onChange: (name: string, value: string) => void;
  /** A colour picked by hand is let go: one step of undo. */
  onDone: () => void;
};

/**
 * A colour as a person picks one: the space's colours by name — what follows the design and both schemes — and, from
 * the swatch beside them, any other by hand. The swatch shows the colour it is.
 */
const ColorField = ({ name, label, value, colors, onChange, onDone }: ColorFieldProps) => {
  const id = useId();
  const swatch = paintSwatchOf(colors, value);

  const handleToken = useCallback(
    (next: string) => {
      onChange(name, next);
      onDone();
    },
    [name, onChange, onDone]
  );

  const handlePicked = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => onChange(name, e.target.value),
    [name, onChange]
  );

  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <label htmlFor={id} className="text-ui-fg-subtle truncate text-[11px] leading-4">
        {label}
      </label>
      <div className="flex min-w-0 items-center gap-1">
        <span
          className="border-ui-line-strong relative size-6 shrink-0 overflow-hidden rounded-md border bg-[repeating-conic-gradient(#d4d4d8_0%_25%,transparent_0%_50%)] bg-size-[8px_8px]"
          title="Choose any colour"
        >
          <span className="absolute inset-0" style={{ background: swatch }} />
          <input
            type="color"
            aria-label={`${label}: choose any colour`}
            className="absolute inset-0 cursor-pointer opacity-0"
            value={hexOf(swatch)}
            onChange={handlePicked}
            onBlur={onDone}
          />
        </span>
        <div className="min-w-0 grow">
          <Select id={id} size="xs" value={value ?? ''} onChange={handleToken}>
            {paintChoicesOf(colors, value).map(option => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </div>
      </div>
    </div>
  );
};

export default ColorField;
