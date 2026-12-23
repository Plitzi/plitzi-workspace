import clsx from 'clsx';
import { memo, use, useCallback } from 'react';

import { labelHint, labelSource, SOURCE_COLOR } from './helpers';
import useInspectorValues from '../../hooks/useInspectorValues';
import InspectorSearchContext from '../../InspectorSearchContext';
import { rowMatches } from '../../search';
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
  const isSetHere = source !== 'none' && source !== 'inherit';
  const found = rowMatches(keyValue, use(InspectorSearchContext));
  const hint = labelHint(source, hasValues, keyValue, inheritData);

  const handleClickResetValue = useCallback(() => {
    if (!hasValues || !keyValue) {
      return;
    }

    resetValue(keyValue);
  }, [resetValue, hasValues, keyValue]);

  // What is set here stands out by its weight, and a dot after the name says where a value comes from, as a folded
  // category's do. Names painted in four colours made the whole panel shout: the
  // accent is for the row a search found.
  const nameClass = clsx('min-w-0 truncate text-left leading-5 transition-colors duration-150', {
    'text-primary-ui font-semibold': found,
    'text-ui-fg-muted': !found && !isSetHere,
    'text-ui-fg font-medium': !found && isSetHere
  });

  return (
    <div
      className={clsx('inspector__label -mr-1.5 flex min-w-0 items-center gap-1 text-xs select-none', className)}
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
      {source !== 'none' && <span aria-hidden className={clsx('size-1 shrink-0 rounded-full', SOURCE_COLOR[source])} />}
    </div>
  );
};

export default memo(InspectorLabel);
