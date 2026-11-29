import FilterChip from './components/FilterChip';

export type FilterChipsOption<T extends string> = {
  value: T;
  label: string;
  count?: number;
  attention?: boolean;
};

export type FilterChipsProps<T extends string> = {
  /** What the list is narrowed by, for a reader. */
  label: string;
  options: readonly FilterChipsOption<T>[];
  value: T;
  onChange: (value: T) => void;
};

/** A list narrowed by one of a few states, each a chip — the one in force pressed, and what waits for a look marked. */
const FilterChips = <T extends string>({ label, options, value, onChange }: FilterChipsProps<T>) => (
  <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
    {options.map(option => (
      <FilterChip
        key={option.value}
        value={option.value}
        label={option.label}
        count={option.count}
        attention={option.attention}
        active={option.value === value}
        onSelect={onChange}
      />
    ))}
  </div>
);

export default FilterChips;
