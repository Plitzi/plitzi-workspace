import clsx from 'clsx';

import { QUIET_FIELDS } from './helpers';

import type { ReactNode } from 'react';

export type CategoryRowsProps = {
  className?: string;
  children?: ReactNode;
};

/**
 * The rows of a category or of a popover, laid out for the width they are given — the panel is resized from 190 to 730 px:
 * one under the other, and side by side in two columns once each has room for its label and two inputs. A row left with
 * no neighbour — which ones are depends on the values and on what is shown — takes the whole line instead of leaving half
 * of it empty; one that needs the width always does (`WHOLE_ROW`). The rows ask this container's width too
 * (`CategorySection`).
 */
const CategoryRows = ({ className, children }: CategoryRowsProps) => (
  <div className={clsx('@container w-full min-w-0', QUIET_FIELDS, className)}>
    <div className="flex flex-wrap items-start gap-x-5 gap-y-2 *:min-w-0 *:grow *:basis-full @min-[36.5rem]:*:basis-[calc(50%-0.625rem)]">
      {children}
    </div>
  </div>
);

export default CategoryRows;
