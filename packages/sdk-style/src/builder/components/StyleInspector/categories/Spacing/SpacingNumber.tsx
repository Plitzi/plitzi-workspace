import clsx from 'clsx';

import type { StyleValue } from '@plitzi/sdk-shared';

export type SpacingNumberProps = {
  /** The side it is, for a reader: "margin top". */
  name: string;
  value?: StyleValue;
  active?: boolean;
  onClick?: () => void;
};

const SpacingNumber = ({ name, value = '', active = false, onClick }: SpacingNumberProps) => (
  <button
    type="button"
    aria-pressed={active}
    aria-label={`${name}: ${String(value)}`}
    title={`${name}: ${String(value)}`}
    className={clsx(
      'focus-visible:outline-primary-500 flex h-5 w-6.5 shrink-0 cursor-pointer items-center justify-center rounded-sm border text-[11px] tabular-nums transition-colors duration-150 focus-visible:outline-2 @min-[13rem]:w-8',
      {
        'text-ui-fg hover:border-ui-line-strong hover:bg-ui-hover border-transparent': !active,
        'border-primary-500/60 bg-primary-500/15 text-primary-ui': active
      }
    )}
    onClick={onClick}
  >
    <span className="truncate">{String(value).replace('px', '')}</span>
  </button>
);

export default SpacingNumber;
