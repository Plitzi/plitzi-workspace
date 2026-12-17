import IconGroup from '@plitzi/plitzi-ui/IconGroup';
import clsx from 'clsx';
import { useCallback, useMemo } from 'react';

import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';
import type { ReactNode } from 'react';

export type OptionIconGroupProps = {
  items?: {
    icon: ReactNode;
    value: StyleValue | Record<StyleCategory, StyleValue> | boolean;
    description?: string;
    isVisible?: boolean;
    active?: boolean;
    size?: 'md' | 'sm' | 'xs' | 'custom';
  }[];
  /** Read-only: the value shown is a token's ("Token values"), not the element's. */
  disabled?: boolean;
  title?: string;
  onChange?: (value: StyleValue | Record<StyleCategory, StyleValue> | boolean) => void;
};

const OptionIconGroup = ({ items = [], disabled, title, onChange }: OptionIconGroupProps) => {
  const itemsParsed = useMemo(
    () => items.filter(item => typeof item.isVisible !== 'boolean' || item.isVisible),
    [items]
  );

  const handleChange = useCallback(
    (value: StyleValue | Record<StyleCategory, StyleValue> | boolean) => () => {
      if (!disabled) {
        onChange?.(value);
      }
    },
    [disabled, onChange]
  );

  return (
    <IconGroup className="w-full px-1.5 py-1" gap={1} size="md">
      {itemsParsed.map((item, i) => (
        <IconGroup.Icon
          size={item.size}
          className={clsx('cursor-pointer rounded-sm p-0.5', {
            'bg-ui-raised': item.active,
            'text-xs': typeof item.icon === 'string',
            'h-5 w-5': item.size !== 'custom',
            // Words, not glyphs (Outside / Inside, Cover / Contain): each takes an equal share, as a segmented control.
            'flex-1 justify-center': item.size === 'custom'
          })}
          active={item.active}
          key={i}
          onClick={handleChange(item.value)}
          icon={typeof item.icon === 'string' ? item.icon : undefined}
          title={title ?? item.description}
          disabled={disabled}
        >
          {typeof item.icon !== 'string' && item.icon}
        </IconGroup.Icon>
      ))}
    </IconGroup>
  );
};

export default OptionIconGroup;
