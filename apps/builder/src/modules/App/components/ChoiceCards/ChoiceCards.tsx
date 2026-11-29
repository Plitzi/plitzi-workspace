import clsx from 'clsx';

import ChoiceCard from './components/ChoiceCard';

import type { ReactNode } from 'react';

export type ChoiceCardsOption<T extends string> = {
  value: T;
  label: ReactNode;
  description?: ReactNode;
  badge?: ReactNode;
  /** The one most people should choose: said beside its label, the same way everywhere. */
  recommended?: boolean;
  disabled?: boolean;
};

export type ChoiceCardsProps<T extends string> = {
  /** The radios' group name, unique on the page. */
  name: string;
  /** What is being chosen, for a reader. */
  label: string;
  options: readonly ChoiceCardsOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Two side by side where the card is wide enough, or one under the other. */
  columns?: 1 | 2;
  className?: string;
};

/**
 * One choice among a few that change how something works — a mode, a provider — each said in a card with what it
 * means, instead of a select whose options are only names.
 */
const ChoiceCards = <T extends string>({
  name,
  label,
  options,
  value,
  onChange,
  columns = 2,
  className
}: ChoiceCardsProps<T>) => (
  <div role="radiogroup" aria-label={label} className={clsx('@container', className)}>
    <div className={clsx('grid gap-2.5', columns === 2 && '@lg:grid-cols-2')}>
      {options.map(option => (
        <ChoiceCard
          key={option.value}
          name={name}
          value={option.value}
          label={option.label}
          description={option.description}
          badge={option.badge}
          recommended={option.recommended}
          disabled={option.disabled}
          checked={option.value === value}
          onSelect={onChange}
        />
      ))}
    </div>
  </div>
);

export default ChoiceCards;
