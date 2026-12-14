import clsx from 'clsx';
import { useCallback } from 'react';

export type ToolButtonProps<T extends string> = {
  tool: T;
  icon: string;
  label: string;
  pressed?: boolean;
  danger?: boolean;
  /** Words drawn beside or instead of the icon: a size, a weight. */
  text?: string;
  onUse: (tool: T) => void;
};

/** One button of what is selected's floating tools: an icon, its words for a reader and in its title. */
const ToolButton = <T extends string>({ tool, icon, label, pressed, danger, text, onUse }: ToolButtonProps<T>) => {
  const handleClick = useCallback(() => onUse(tool), [onUse, tool]);

  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      className={clsx(
        'flex h-7 min-w-7 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-md px-1 text-xs whitespace-nowrap',
        {
          'bg-ui-active text-ui-fg': pressed,
          'text-ui-fg-muted hover:bg-ui-hover hover:text-ui-fg': !pressed && !danger,
          'text-red-600 hover:bg-red-500/10 dark:text-red-400': danger
        }
      )}
      onClick={handleClick}
    >
      {icon !== '' && <i className={icon} aria-hidden />}
      {text !== undefined && <span className="tabular-nums">{text}</span>}
    </button>
  );
};

export default ToolButton;
