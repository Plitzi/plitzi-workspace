import type { ReactNode } from 'react';

export type MotionSectionProps = {
  title: string;
  children: ReactNode;
};

/** A band of the tab, headed the way the style inspector's categories are. */
const MotionSection = ({ title, children }: MotionSectionProps) => (
  <section aria-label={title} className="border-ui-line flex flex-col border-b">
    <h3 className="text-ui-fg bg-ui-active/50 m-0 flex h-8 items-center px-3 text-xs font-medium">{title}</h3>
    <div className="flex flex-col gap-2 p-3">{children}</div>
  </section>
);

export default MotionSection;
