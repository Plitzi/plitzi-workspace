import clsx from 'clsx';

import type { ReactNode } from 'react';

export type InspectorSectionProps = {
  title: string;
  /** One line under the title, saying what the section is for. */
  hint?: string;
  /** Which part of the inspector it is, for what opens it there (a task's lens in the editor). */
  part?: string;
  /** Just opened from elsewhere: said for a moment, so the eye lands on it. */
  highlighted?: boolean;
  children: ReactNode;
};

/** One part of the inspector: its title, what it is for, and what it holds. */
const InspectorSection = ({ title, hint, part, highlighted = false, children }: InspectorSectionProps) => (
  <section
    className={clsx(
      'border-ui-line flex scroll-mt-2 flex-col gap-3 border-b px-5 py-5 transition-colors duration-700 last:border-b-0',
      { 'bg-primary-500/8': highlighted }
    )}
    aria-label={title}
    data-part={part}
  >
    <div className="flex flex-col gap-1">
      <span className="text-ui-fg-subtle text-[11px] font-semibold tracking-wide uppercase">{title}</span>
      {hint && <span className="text-ui-fg-subtle text-xs">{hint}</span>}
    </div>
    {children}
  </section>
);

export default InspectorSection;
