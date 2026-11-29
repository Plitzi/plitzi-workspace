import type { ReactNode } from 'react';

export type SettingGroupProps = {
  /** What the rows under it are about — the choice above them, named. */
  title: ReactNode;
  children: ReactNode;
};

/**
 * Rows of a `ViewSection` that belong together under a small heading — what a choice above them opened — parted from
 * each other by the same lines as the rest of the card.
 */
const SettingGroup = ({ title, children }: SettingGroupProps) => (
  <div className="flex flex-col">
    <span className="text-ui-fg-subtle px-5 pt-4 text-[11px] font-semibold tracking-wider uppercase">{title}</span>
    <div className="divide-ui-line flex flex-col divide-y">{children}</div>
  </div>
);

export default SettingGroup;
