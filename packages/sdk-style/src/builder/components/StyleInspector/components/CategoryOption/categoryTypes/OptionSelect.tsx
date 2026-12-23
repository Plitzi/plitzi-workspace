import Select from '@plitzi/plitzi-ui/Select';
import clsx from 'clsx';

import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';
import type { ReactNode } from 'react';

export type OptionSelectProps = {
  className?: string;
  /** What it is called for a reader. */
  name?: string;
  children?: ReactNode;
  value?: StyleValue;
  /** Read-only: the value shown is a token's ("Token values"), not the element's. */
  disabled?: boolean;
  title?: string;
  onChange?: (value: StyleValue | Record<StyleCategory, StyleValue>) => void;
};

const OptionSelect = ({ children, className, value, disabled, title, name, onChange }: OptionSelectProps) => {
  return (
    <Select
      size="xs"
      value={value}
      disabled={disabled}
      title={title}
      aria-label={name}
      onChange={onChange}
      className={clsx('w-full min-w-0', className)}
    >
      {children}
    </Select>
  );
};

export default OptionSelect;
