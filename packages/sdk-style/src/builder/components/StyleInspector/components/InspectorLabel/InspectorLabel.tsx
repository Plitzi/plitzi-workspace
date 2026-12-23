import clsx from 'clsx';
import { memo, use, useCallback } from 'react';

import { labelHint, labelSource } from './helpers';
import useInspectorValues from '../../hooks/useInspectorValues';
import StyleInspectorContext from '../../StyleInspectorContext';

import type { StyleCategory } from '@plitzi/sdk-shared';
import type { ReactNode } from 'react';

export type InspectorLabelProps = {
  className?: string;
  children?: ReactNode;
  keyValue?: StyleCategory[];
};

const InspectorLabel = ({ keyValue, children, className }: InspectorLabelProps) => {
  const { resetValue, inheritData } = use(StyleInspectorContext);
  const flags = useInspectorValues({ keys: keyValue, asValue: false });
  const { hasValues } = flags;
  const source = labelSource(flags);
  const hint = labelHint(source, hasValues, keyValue, inheritData);

  const handleClickResetValue = useCallback(() => {
    if (!hasValues || !keyValue) {
      return;
    }

    resetValue(keyValue);
  }, [resetValue, hasValues, keyValue]);

  return (
    <div
      // The tint's room is taken outside the row, so a name starts where its category's does, tinted or not.
      className={clsx('inspector__label -ml-1 flex min-w-0 items-center text-xs select-none', className)}
      title={hint ?? (typeof children === 'string' ? children : undefined)}
    >
      <label
        className={clsx('m-0 truncate rounded-sm px-1 leading-5 transition-colors duration-150', {
          'text-ui-fg-muted': source === 'none',
          // Where a value comes from is told by a tint, not a block of colour: a panel where half the rows inherit
          // something reads as calm, and the rows set on this selector are the ones that stand out.
          'bg-sky-500/12 text-sky-700 dark:bg-sky-400/12 dark:text-sky-300': source === 'value',
          'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/12 dark:text-emerald-300': source === 'variable',
          'bg-violet-500/12 text-violet-700 dark:bg-violet-400/14 dark:text-violet-300': source === 'binding',
          'text-amber-700 dark:text-amber-400/90': source === 'inherit',
          'cursor-pointer hover:bg-red-500/12 hover:text-red-700 hover:line-through dark:hover:bg-red-400/12 dark:hover:text-red-300':
            hasValues
        })}
        onClick={handleClickResetValue}
      >
        {children}
      </label>
    </div>
  );
};

export default memo(InspectorLabel);
