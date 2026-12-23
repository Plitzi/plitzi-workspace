import clsx from 'clsx';

import { QUIET_FIELDS } from './helpers';

import type { ReactNode } from 'react';

export type CategoryRowsProps = {
  className?: string;
  children?: ReactNode;
};

/**
 * The rows of a category or of a popover, laid out for the width they are given — the panel is resized from 190 to 730 px:
 * one under the other, then in two columns, so room shows more properties and not longer fields. A row of one value has a
 * column as soon as there are two; one that needs more keeps the whole line for longer, or always (`RowRoom`). A row left
 * with no neighbour stays in its column: categories are ordered so that only their last one is. The rows ask this
 * container's width too (`CategorySection`).
 */
const CategoryRows = ({ className, children }: CategoryRowsProps) => (
  <div className={clsx('@container w-full min-w-0', QUIET_FIELDS, className)}>
    <div className="grid grid-cols-1 items-start gap-x-5 gap-y-2 *:min-w-0 @min-[26.5rem]:grid-cols-2">{children}</div>
  </div>
);

export default CategoryRows;
