import Select from '@plitzi/plitzi-ui/Select';
import clsx from 'clsx';
import { Children, Fragment, isValidElement } from 'react';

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

const offers = (children: ReactNode, value: string): boolean =>
  Children.toArray(children).some(child => {
    if (!isValidElement<{ value?: string | number; children?: ReactNode }>(child)) {
      return false;
    }

    return child.type === 'optgroup' || child.type === Fragment
      ? offers(child.props.children, value)
      : String(child.props.value ?? '') === value;
  });

/**
 * One of the values a property takes. A value that is none of them — a token's, one written as CSS — is offered as it
 * is, and so is having none: left out, the browser shows the first of the list as the one chosen.
 */
const OptionSelect = ({ children, className, value, disabled, title, name, onChange }: OptionSelectProps) => {
  const held = typeof value === 'string' || typeof value === 'number' ? String(value) : '';

  return (
    <Select
      size="xs"
      value={held}
      disabled={disabled}
      title={title}
      aria-label={name}
      onChange={onChange}
      className={clsx('w-full min-w-0', className)}
    >
      {!offers(children, held) && (
        <option value={held} disabled={held === ''}>
          {held === '' ? 'Not set' : held}
        </option>
      )}
      {children}
    </Select>
  );
};

export default OptionSelect;
