import clsx from 'clsx';

import type { ComponentProps } from 'react';

export type RowActionProps = Omit<ComponentProps<'button'>, 'children' | 'className' | 'type'> & {
  icon: string;
  title: string;
  /** It takes something away: red as it is reached, not from across the panel. */
  danger?: boolean;
};

/** What a row offers to do, as an icon: quiet at rest, a target of 24 px, reached with the keyboard as well. */
const RowAction = ({ icon, title, danger = false, ...rest }: RowActionProps) => (
  <button
    type="button"
    title={title}
    aria-label={title}
    className={clsx(
      'text-ui-fg-muted hover:bg-ui-hover focus-visible:ring-primary-500/60 flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-xs transition-colors outline-none focus-visible:ring-2',
      danger ? 'hover:text-red-600 dark:hover:text-red-400' : 'hover:text-ui-fg'
    )}
    {...rest}
  >
    <i className={icon} aria-hidden />
  </button>
);

export default RowAction;
