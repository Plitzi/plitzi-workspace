import clsx from 'clsx';

import type { ReactNode, Ref } from 'react';

export type ToolButtonProps = {
  /** What a press does: its name to a reader, and on hover. */
  title: string;
  /** What hovering says after the name: what the press does to what is on screen. */
  hint?: string;
  /** A Font Awesome class. */
  icon?: string;
  /** Drawn instead of `icon`: an SVG, or an icon with a count on it. */
  children?: ReactNode;
  /** For a button that is on or off, or one of several: says which, to the eye and to a reader. */
  active?: boolean;
  /** For a button that opens a panel: whether it is open. */
  expanded?: boolean;
  ref?: Ref<HTMLButtonElement>;
  disabled?: boolean;
  onClick?: () => void;
};

/**
 * An icon that acts, 28 px square: the whole square is pressed and lights up under the pointer. An icon with a click on
 * it was 16 px to aim at, and one drawn as an SVG was no button to a keyboard.
 */
const ToolButton = ({
  title,
  hint,
  icon,
  children,
  active,
  expanded,
  disabled = false,
  ref,
  onClick
}: ToolButtonProps) => (
  <button
    ref={ref}
    type="button"
    title={hint ? `${title} — ${hint}` : title}
    aria-label={title}
    aria-pressed={active}
    aria-expanded={expanded}
    disabled={disabled}
    className={clsx(
      'focus-visible:ring-primary-500 flex size-7 shrink-0 items-center justify-center rounded-md outline-none focus-visible:ring-2',
      {
        'text-ui-fg-subtle cursor-not-allowed opacity-60': disabled,
        'hover:bg-ui-active cursor-pointer transition-colors': !disabled,
        'text-ui-fg': !disabled && !active,
        'bg-ui-active text-primary-ui': !disabled && active
      }
    )}
    onClick={onClick}
  >
    {children ?? <i className={icon} aria-hidden />}
  </button>
);

export default ToolButton;
