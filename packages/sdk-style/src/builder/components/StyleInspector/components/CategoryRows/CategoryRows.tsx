import clsx from 'clsx';

import type { ReactNode } from 'react';

export type CategoryRowsProps = {
  className?: string;
  children?: ReactNode;
};

/**
 * The rows of a category or of a popover, laid out for the width they are given — the panel is resized from 190 to 730 px:
 * one under the other, and side by side in two columns once each has room for its label and two inputs. What needs the
 * whole width (`WHOLE_ROW`) takes both columns. The rows ask this container's width too (`CategorySection`).
 */
const CategoryRows = ({ className, children }: CategoryRowsProps) => (
  <div className={clsx('@container w-full min-w-0', className)}>
    <div className="grid grid-cols-1 items-start gap-x-5 gap-y-2 @min-[36.5rem]:grid-cols-2">{children}</div>
  </div>
);

export default CategoryRows;
