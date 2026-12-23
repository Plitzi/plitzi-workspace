import type { ReactNode } from 'react';

export type RowToggleProps = {
  /** A Font Awesome class, or a drawing. */
  icon: ReactNode;
  pressed: boolean;
  /** What pressing it does now. */
  title: string;
  onClick: () => void;
  /** The row's control. */
  children: ReactNode;
};

/** A row's control with a button beside it for what goes with its value: each corner of a radius, a direction reversed. */
const RowToggle = ({ icon, pressed, title, onClick, children }: RowToggleProps) => (
  <div className="flex min-w-0 items-center gap-1.5">
    <div className="min-w-0 grow">{children}</div>
    <button
      type="button"
      className="focus-visible:outline-primary-500 border-ui-line-strong bg-ui-raised text-ui-fg-subtle hover:bg-ui-active hover:text-ui-fg aria-pressed:bg-ui-active aria-pressed:text-primary-ui flex size-6.5 shrink-0 cursor-pointer items-center justify-center rounded-sm border transition-colors duration-150 focus-visible:outline-2 [&_svg]:size-4"
      aria-pressed={pressed}
      title={title}
      aria-label={title}
      onClick={onClick}
    >
      {typeof icon === 'string' ? <i className={`${icon} text-xs`} /> : icon}
    </button>
  </div>
);

export default RowToggle;
