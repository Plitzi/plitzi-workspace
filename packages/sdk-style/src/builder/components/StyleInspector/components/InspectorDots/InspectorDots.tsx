import clsx from 'clsx';

import useInspectorValues from '../../hooks/useInspectorValues';
import { SOURCE_COLOR } from '../InspectorLabel/helpers';

import type { StyleCategory } from '@plitzi/sdk-shared';

const DOT = 'size-1.5 rounded-full';

export type InspectorDotsProps = {
  styleKeys?: StyleCategory[];
};

/** The same four sources a row's dot tells, summed up for a whole category. */
const InspectorDots = ({ styleKeys }: InspectorDotsProps) => {
  const { hasInherit, hasBinding, hasVariables, hasValues } = useInspectorValues({ keys: styleKeys, asValue: false });

  return (
    <div className="flex items-center gap-1.5">
      {hasValues && <div className={clsx(DOT, SOURCE_COLOR.value)} title="Has values set on this selector" />}
      {hasVariables && <div className={clsx(DOT, SOURCE_COLOR.variable)} title="Uses tokens" />}
      {hasBinding && <div className={clsx(DOT, SOURCE_COLOR.binding)} title="Has values bound to data" />}
      {hasInherit && <div className={clsx(DOT, SOURCE_COLOR.inherit)} title="Inherits values from elsewhere" />}
    </div>
  );
};

export default InspectorDots;
