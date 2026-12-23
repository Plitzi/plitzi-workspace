export type RowToggleProps = {
  /** A Font Awesome class. */
  icon: string;
  pressed: boolean;
  /** What pressing it does now. */
  title: string;
  onClick: () => void;
};

/** The button beside a row's control that opens more of it: each corner of a radius, the curve of an easing. */
const RowToggle = ({ icon, pressed, title, onClick }: RowToggleProps) => (
  <button
    type="button"
    className="focus-visible:outline-primary-500 border-ui-line-strong bg-ui-raised text-ui-fg-muted hover:bg-ui-hover hover:text-ui-fg aria-pressed:bg-ui-active aria-pressed:text-primary-ui flex size-6.5 shrink-0 cursor-pointer items-center justify-center rounded-sm border transition-colors duration-150 focus-visible:outline-2"
    aria-pressed={pressed}
    title={title}
    aria-label={title}
    onClick={onClick}
  >
    <i className={`${icon} text-xs`} />
  </button>
);

export default RowToggle;
