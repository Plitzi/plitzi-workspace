import clsx from 'clsx';

import type { ReactNode } from 'react';

export type SettingRowProps = {
  label: ReactNode;
  /** What it changes, in a sentence a first-timer reads — never the field's name again. */
  description?: ReactNode;
  /** The control the label names, so a click on it focuses the control and a reader announces both. */
  htmlFor?: string;
  /**
   * `side` puts the control at the right of its words, as a settings page reads; `stack` under them, for a control
   * that needs the width — a text of several lines, a list.
   */
  layout?: 'side' | 'stack';
  className?: string;
  children: ReactNode;
};

/**
 * One setting of a `ViewSection` with `rows`: what it is and what it changes on the left, the control on the right —
 * under them when the card is narrow. The label is the setting's; the control below carries none of its own.
 */
const SettingRow = ({ label, description, htmlFor, layout = 'side', className, children }: SettingRowProps) => (
  <div className={clsx('@container px-5 py-4', className)}>
    <div
      className={clsx(
        'grid gap-x-8 gap-y-2.5',
        layout === 'side' && '@lg:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] @lg:items-center'
      )}
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        {htmlFor !== undefined && (
          <label htmlFor={htmlFor} className="text-ui-fg text-sm font-medium">
            {label}
          </label>
        )}
        {htmlFor === undefined && <span className="text-ui-fg text-sm font-medium">{label}</span>}
        {description && <span className="text-ui-fg-subtle text-xs leading-relaxed">{description}</span>}
      </div>
      <div className="flex min-w-0 flex-col gap-2">{children}</div>
    </div>
  </div>
);

export default SettingRow;
