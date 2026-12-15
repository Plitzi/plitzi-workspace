import clsx from 'clsx';
import { useCallback } from 'react';

export type InspectorActionProps = {
  icon: string;
  /** What it does, for a reader and as its tooltip. */
  label: string;
  danger?: boolean;
  /** A toggle shows whether it is on. */
  pressed?: boolean;
  onAct: () => void;
};

/** One action on what is in hand, as an icon beside its title: the inspector's room is for its values. */
const InspectorAction = ({ icon, label, danger = false, pressed, onAct }: InspectorActionProps) => {
  const handleClick = useCallback(() => onAct(), [onAct]);

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      className={clsx(
        'focus-visible:ring-primary-500 flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-xs outline-none focus-visible:ring-2',
        {
          'text-red-600 hover:bg-red-500/10 dark:text-red-400': danger,
          'text-ui-fg-muted hover:bg-ui-hover hover:text-ui-fg': !danger && !pressed,
          'bg-ui-active text-ui-fg': !danger && pressed
        }
      )}
      onClick={handleClick}
    >
      <i className={icon} aria-hidden />
    </button>
  );
};

export default InspectorAction;
