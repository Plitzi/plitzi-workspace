import clsx from 'clsx';
import { Children, useMemo } from 'react';

import useInspectorValues from '../../hooks/useInspectorValues';
import { FIELD_EDGES } from '../CategoryRows';
import InspectorLabel from '../InspectorLabel';
import CategorySectionContext from './CategorySectionContext';
import { ROOM_CLASS } from './helpers';
import { labelSource } from '../InspectorLabel/helpers';

import type { RowRoom } from './helpers';
import type { StyleCategory } from '@plitzi/sdk-shared';
import type { ReactNode } from 'react';

export type CategorySectionProps = {
  children?: ReactNode;
  label: ReactNode;
  keys?: StyleCategory[];
  /** How much of a line it needs. By default, what its number of controls does: `one` or `two`. */
  room?: RowRoom;
};

/**
 * A row of the inspector, the only shape one has: what it is called on the left, its controls on the right — so every
 * control of the panel starts at the same place. Two controls share the row while each keeps room for its value and its
 * unit (four, for the `sides`), and go one under the other when they would not; in a panel narrower than a label and a
 * control, the label goes on top. The widths are those of the `CategoryRows` it is in.
 */
const CategorySection = ({ children, label, keys, room }: CategorySectionProps) => {
  const single = Children.toArray(children).length === 1;
  const said = useMemo(
    () => (single ? { keys, name: typeof label === 'string' ? label : undefined } : {}),
    [keys, label, single]
  );

  // A default is read, not shouted: what somebody set is what the eye finds. A row of no property — an item of a list, a
  // layer — edits something that is already set.
  const flags = useInspectorValues({ keys, asValue: false });
  const source = keys?.length ? labelSource(flags) : undefined;

  return (
    <div className={clsx('flex flex-col gap-x-2 gap-y-0.5', ROOM_CLASS[room ?? (single ? 'one' : 'two')])}>
      <InspectorLabel className="h-6.5" keyValue={keys}>
        {label}
      </InspectorLabel>
      <div
        data-from={source}
        className={clsx(
          'grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,max(5.25rem,calc(50%-0.1875rem))),1fr))] gap-1.5',
          FIELD_EDGES,
          {
            '[--color-ui-fg:var(--color-ui-fg-subtle)]': source === 'none',
            '@min-[35rem]:grid-cols-[repeat(auto-fit,minmax(calc(25%-0.28125rem),1fr))]': room === 'sides'
          }
        )}
      >
        <CategorySectionContext value={said}>{children}</CategorySectionContext>
      </div>
    </div>
  );
};

export default CategorySection;
