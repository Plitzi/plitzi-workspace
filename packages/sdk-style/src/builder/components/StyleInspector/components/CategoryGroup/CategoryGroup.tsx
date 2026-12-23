import CategoryRows from '../CategoryRows';

import type { ReactNode } from 'react';

export type CategoryGroupProps = {
  title: string;
  children?: ReactNode;
};

/** Rows that go together under a title of their own, so a long category or editor reads in parts: Outline, Table. */
const CategoryGroup = ({ title, children }: CategoryGroupProps) => (
  <section className="flex flex-col gap-1.5" aria-label={title}>
    <h4 className="text-ui-fg-subtle after:bg-ui-line m-0 flex items-center gap-2 text-[11px] font-medium after:h-px after:grow">
      {title}
    </h4>
    <CategoryRows>{children}</CategoryRows>
  </section>
);

export default CategoryGroup;
