import clsx from 'clsx';
import { useCallback } from 'react';

export type FilterChipProps<T extends string> = {
  value: T;
  label: string;
  /** How many it would show — said after the label, left out when unknown. */
  count?: number;
  /** A filter that asks for a look — what waits for someone — drawn in the caution's colour. */
  attention?: boolean;
  active: boolean;
  onSelect: (value: T) => void;
};

/** One filter of a list: pressed when it is the one in force. */
const FilterChip = <T extends string>({
  value,
  label,
  count,
  attention = false,
  active,
  onSelect
}: FilterChipProps<T>) => {
  const handleClick = useCallback(() => onSelect(value), [value, onSelect]);

  return (
    <button
      type="button"
      aria-pressed={active}
      className={clsx(
        'focus-visible:outline-primary-500 inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs transition-colors duration-150 focus-visible:outline-2',
        // The builder's one mark of what is chosen: the menu's, the element picker's.
        active &&
          'border-primary-300 bg-primary-50 text-primary-700 dark:border-primary-400/40 dark:bg-primary-400/15 dark:text-primary-200 font-medium',
        !active &&
          attention &&
          'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-400/40 dark:bg-amber-400/10 dark:text-amber-300',
        !active && !attention && 'border-ui-line-strong text-ui-fg-muted hover:text-ui-fg hover:border-ui-fg-subtle'
      )}
      onClick={handleClick}
    >
      {label}
      {count !== undefined && <span className={active ? 'opacity-80' : 'text-ui-fg-subtle'}>{count}</span>}
    </button>
  );
};

export default FilterChip;
