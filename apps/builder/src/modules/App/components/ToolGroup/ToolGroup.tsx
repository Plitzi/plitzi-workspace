import clsx from 'clsx';

import type { ReactNode } from 'react';

export type ToolGroupProps = {
  /** What its buttons are about, for a reader: "History". */
  label: string;
  className?: string;
  /** `ToolButton`s, or a state shown between them. */
  children: ReactNode;
};

/** Icon buttons that belong together, on one ground: 32 px tall, as every control of the header. */
const ToolGroup = ({ label, className, children }: ToolGroupProps) => (
  <div
    role="group"
    aria-label={label}
    className={clsx('bg-ui-raised flex h-8 shrink-0 items-center gap-0.5 rounded-lg p-0.5', className)}
  >
    {children}
  </div>
);

export default ToolGroup;
