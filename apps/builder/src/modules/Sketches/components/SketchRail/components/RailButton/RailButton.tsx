import clsx from 'clsx';
import { useCallback } from 'react';

export type RailButtonProps<T extends string> = {
  value: T;
  icon: string;
  label: string;
  /** Its key, said in its title. */
  shortcut?: string;
  /** Its number key, drawn small in its corner. */
  digit?: string;
  pressed?: boolean;
  disabled?: boolean;
  onPress: (value: T) => void;
};

/** One square button of the rail: an icon, its words and key in its title, lit while it is the one in use. */
const RailButton = <T extends string>({
  value,
  icon,
  label,
  shortcut,
  digit,
  pressed,
  disabled,
  onPress
}: RailButtonProps<T>) => {
  const handleClick = useCallback(() => onPress(value), [onPress, value]);

  return (
    <button
      type="button"
      title={[label, [shortcut?.toUpperCase(), digit].filter(Boolean).join(' · ')].filter(Boolean).join(' — ')}
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      className={clsx(
        'relative flex size-8 cursor-pointer items-center justify-center rounded-md text-sm transition-colors disabled:cursor-default disabled:opacity-40',
        {
          'bg-primary-500 text-white': pressed,
          'text-ui-fg-muted hover:bg-ui-hover hover:text-ui-fg': !pressed
        }
      )}
      onClick={handleClick}
    >
      <i className={icon} aria-hidden />
      {digit && (
        <span
          aria-hidden
          className={clsx('absolute right-0.5 bottom-0 text-[8px] leading-none tabular-nums', {
            'text-white/80': pressed,
            'text-ui-fg-subtle': !pressed
          })}
        >
          {digit}
        </span>
      )}
    </button>
  );
};

export default RailButton;
