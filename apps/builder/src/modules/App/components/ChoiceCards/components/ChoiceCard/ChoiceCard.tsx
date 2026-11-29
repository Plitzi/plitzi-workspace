import clsx from 'clsx';
import { useCallback } from 'react';

import type { ReactNode } from 'react';

export type ChoiceCardProps<T extends string> = {
  name: string;
  value: T;
  label: ReactNode;
  description?: ReactNode;
  /** Beside the label: Recommended, or what the plan lacks. */
  badge?: ReactNode;
  recommended?: boolean;
  checked: boolean;
  disabled?: boolean;
  onSelect: (value: T) => void;
};

/** One choice of a `ChoiceCards`: a radio a keyboard moves through, drawn as a card that says what choosing it means. */
const ChoiceCard = <T extends string>({
  name,
  value,
  label,
  description,
  badge,
  recommended = false,
  checked,
  disabled = false,
  onSelect
}: ChoiceCardProps<T>) => {
  const handleChange = useCallback(() => onSelect(value), [value, onSelect]);

  return (
    <label
      className={clsx(
        'has-focus-visible:outline-primary-500 flex gap-3 rounded-lg border p-3.5 transition-colors duration-150 has-focus-visible:outline-2',
        checked
          ? 'border-primary-500 bg-primary-50 dark:border-primary-400 dark:bg-primary-400/10'
          : 'border-ui-line bg-ui-raised hover:border-ui-line-strong',
        disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        className="border-ui-line-strong bg-ui-field checked:border-primary-500 dark:checked:border-primary-400 mt-0.5 size-4 shrink-0 cursor-[inherit] appearance-none rounded-full border transition-[border-width] duration-150 checked:border-[5px] focus-visible:outline-none"
        onChange={handleChange}
      />
      <span className="flex min-w-0 flex-col gap-1">
        <span className="text-ui-fg flex flex-wrap items-center gap-2 text-sm font-semibold">
          {label}
          {recommended && (
            <span className="bg-primary-100 text-primary-700 dark:bg-primary-400/20 dark:text-primary-200 rounded-full px-2 py-0.5 text-[10px] font-semibold">
              Recommended
            </span>
          )}
          {badge}
        </span>
        {description && <span className="text-ui-fg-muted text-xs leading-relaxed">{description}</span>}
      </span>
    </label>
  );
};

export default ChoiceCard;
