import CategoryRows from '../CategoryRows';

import type { ReactNode } from 'react';

export type CategoryGroupProps = {
  title: string;
  children?: ReactNode;
};

/** Rows that go together under a title of their own, so a long category or editor reads in parts: Outline, Table. */
const CategoryGroup = ({ title, children }: CategoryGroupProps) => (
  <section className="flex flex-col gap-1.5" aria-label={title}>
    <h4 className="text-ui-fg-subtle m-0 text-[11px] font-semibold tracking-wide uppercase">{title}</h4>
    <CategoryRows>{children}</CategoryRows>
  </section>
);

export default CategoryGroup;
