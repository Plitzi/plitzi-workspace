import clsx from 'clsx';
import { Children, useMemo } from 'react';

import { WHOLE_ROW } from '../CategoryRows';
import InspectorLabel from '../InspectorLabel';
import CategorySectionContext from './CategorySectionContext';

import type { StyleCategory } from '@plitzi/sdk-shared';
import type { ReactNode } from 'react';

export type CategorySectionProps = {
  children?: ReactNode;
  label: ReactNode;
  keys?: StyleCategory[];
  /** For a control of many parts — seven icons, the four sides: the whole line, and the label on top for longer. */
  wide?: boolean;
};

/**
 * A row of the inspector, the only shape one has: what it is called on the left, its controls on the right — so every
 * control of the panel starts at the same place. Two controls share the row while each keeps room for its value and its
 * unit (four, in a `wide` one), and go one under the other when they would not; in a panel narrower than a label and a
 * control, the label goes on top. The widths are those of the `CategoryRows` it is in.
 */
const CategorySection = ({ children, label, keys, wide = false }: CategorySectionProps) => {
  const single = Children.toArray(children).length === 1;
  const said = useMemo(
    () => (single ? { keys, name: typeof label === 'string' ? label : undefined } : {}),
    [keys, label, single]
  );

  return (
    <div
      className={clsx('flex flex-col gap-x-2 gap-y-0.5', {
        '@min-[13rem]:grid @min-[13rem]:grid-cols-[5.5rem_minmax(0,1fr)]': !wide,
        [`${WHOLE_ROW} @min-[17rem]:grid @min-[17rem]:grid-cols-[5.5rem_minmax(0,1fr)]`]: wide
      })}
    >
      <InspectorLabel className="h-6.5" keyValue={keys}>
        {label}
      </InspectorLabel>
      <div
        className={clsx(
          'grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,max(5.25rem,calc(50%-0.1875rem))),1fr))] gap-1.5',
          {
            '@min-[36.5rem]:grid-cols-[repeat(auto-fit,minmax(calc(25%-0.28125rem),1fr))]': wide
          }
        )}
      >
        <CategorySectionContext value={said}>{children}</CategorySectionContext>
      </div>
    </div>
  );
};

export default CategorySection;
