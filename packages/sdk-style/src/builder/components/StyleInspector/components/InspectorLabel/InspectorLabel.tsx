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

  // Where a value comes from is told by its colour, and by its weight when it is set here — never by a block behind it:
  // one stuck out of the line every name, input and title of the panel starts on.
  const nameClass = clsx('min-w-0 truncate text-left leading-5 transition-colors duration-150', {
    'text-ui-fg-muted': source === 'none',
    'font-medium text-sky-700 dark:text-sky-300': source === 'value',
    'font-medium text-emerald-700 dark:text-emerald-300': source === 'variable',
    'font-medium text-violet-700 dark:text-violet-300': source === 'binding',
    'text-amber-700 dark:text-amber-400/90': source === 'inherit'
  });

  return (
    <div
      className={clsx('inspector__label flex min-w-0 items-center text-xs select-none', className)}
      title={hint ?? (typeof children === 'string' ? children : undefined)}
    >
      {hasValues && (
        <button
          type="button"
          className={clsx(
            nameClass,
            'focus-visible:outline-primary-500 cursor-pointer rounded-xs hover:text-red-700 hover:line-through focus-visible:outline-2 dark:hover:text-red-300'
          )}
          onClick={handleClickResetValue}
        >
          {children}
        </button>
      )}
      {!hasValues && <span className={nameClass}>{children}</span>}
    </div>
  );
};

export default memo(InspectorLabel);
