import clsx from 'clsx';
import { Children, useMemo } from 'react';

import InspectorLabel from '../InspectorLabel';
import CategorySectionContext from './CategorySectionContext';

import type { StyleCategory } from '@plitzi/sdk-shared';
import type { ReactNode } from 'react';

export type CategorySectionProps = {
  className?: string;
  children?: ReactNode;
  label: ReactNode;
  keys?: StyleCategory[];
};

/**
 * A row of the inspector, the only shape one has: what it is called on the left, its controls on the right — so every
 * control of the panel starts at the same place. Two controls share the row while each keeps room for its value and its
 * unit, and go one under the other when they would not; in a panel narrower than a label and a control, the label goes on
 * top. The widths are those of the `CategoryRows` it is in.
 */
const CategorySection = ({ children, className, label, keys }: CategorySectionProps) => {
  const single = Children.toArray(children).length === 1;
  const said = useMemo(
    () => (single ? { keys, name: typeof label === 'string' ? label : undefined } : {}),
    [keys, label, single]
  );

  return (
    <div
      className={clsx(
        'flex w-full min-w-0 flex-col gap-0.5 @min-[13rem]:grid @min-[13rem]:grid-cols-[5.5rem_minmax(0,1fr)] @min-[13rem]:gap-2',
        className
      )}
    >
      <InspectorLabel className="h-6.5" keyValue={keys}>
        {label}
      </InspectorLabel>
      <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,max(5.25rem,calc(50%-0.1875rem))),1fr))] gap-1.5">
        <CategorySectionContext value={said}>{children}</CategorySectionContext>
      </div>
    </div>
  );
};

export default CategorySection;
