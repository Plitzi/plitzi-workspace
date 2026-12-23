import clsx from 'clsx';
import { useCallback } from 'react';

import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';
import type { ReactNode } from 'react';

export type OptionIconGroupItem = {
  /** A Font Awesome class, or a drawing. */
  icon?: ReactNode;
  /** A word instead of an icon, where no icon says it: Cover, Contain. */
  text?: string;
  value: StyleValue | Record<StyleCategory, StyleValue> | boolean;
  description?: string;
  active?: boolean;
};

export type OptionIconGroupProps = {
  items?: OptionIconGroupItem[];
  /** What it is called for a reader. */
  name?: string;
  /** Read-only: the value shown is a token's ("Token values"), not the element's. */
  disabled?: boolean;
  title?: string;
  onChange?: (value: StyleValue | Record<StyleCategory, StyleValue> | boolean) => void;
};

/**
 * One of a few values, each a cell of the same bar: as tall as an input and drawn as one, its cells sharing the whole
 * width — the one chosen is a filled cell, wherever the panel's edge is, in the accent's colour once somebody chose it.
 */
const OptionIconGroup = ({ items = [], name, disabled, title, onChange }: OptionIconGroupProps) => {
  const handleChange = useCallback((value: OptionIconGroupItem['value']) => () => onChange?.(value), [onChange]);

  return (
    <div
      role="group"
      aria-label={name}
      className={clsx(
        'border-ui-line-strong bg-ui-raised flex h-6.5 w-full min-w-0 items-stretch gap-px rounded-sm border p-px',
        { 'opacity-60': disabled }
      )}
    >
      {items.map(({ icon, text, value, description, active = false }, i) => (
        <button
          key={i}
          type="button"
          aria-pressed={active}
          aria-label={text ? undefined : description}
          title={title ?? (description || undefined)}
          disabled={disabled}
          className={clsx(
            'focus-visible:outline-primary-500 flex min-w-fit flex-1 cursor-pointer items-center justify-center rounded-[3px] text-xs transition-colors duration-150 focus-visible:outline-2 disabled:cursor-not-allowed [&_svg]:size-4 [&_svg]:max-w-full',
            {
              'bg-ui-panel text-primary-ui in-data-[from=none]:text-ui-fg-muted in-data-[from=inherit]:text-ui-fg shadow-xs dark:bg-white/10 dark:shadow-none':
                active,
              'text-ui-fg-subtle hover:text-ui-fg-muted': !active
            }
          )}
          onClick={handleChange(value)}
        >
          {text && <span className="px-1 whitespace-nowrap">{text}</span>}
          {!text && (typeof icon === 'string' ? <i className={icon} /> : icon)}
        </button>
      ))}
    </div>
  );
};

export default OptionIconGroup;
