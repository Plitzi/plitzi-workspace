import clsx from 'clsx';

export type AttentionMarkProps = {
  /** How many things ask for a look. Nothing is drawn for none. */
  count: number;
  /** `danger` when one of them is broken, `caution` when they only ask for a look. */
  tone?: 'caution' | 'danger';
  /** What the count is of, for a reader and a tooltip: "2 actions to look at". */
  label: string;
};

/**
 * What a part holds that asks for a look, said beside its name wherever it is listed — a menu's entry, a tab — so a
 * warning is never found only by opening the part it is in.
 */
const AttentionMark = ({ count, tone = 'caution', label }: AttentionMarkProps) => {
  if (count <= 0) {
    return null;
  }

  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={clsx(
        'inline-flex min-w-4.5 items-center justify-center rounded-full px-1.5 text-[10px] leading-4 font-semibold tabular-nums',
        tone === 'danger'
          ? 'bg-red-100 text-red-700 dark:bg-red-400/15 dark:text-red-300'
          : 'bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300'
      )}
    >
      {count}
    </span>
  );
};

export default AttentionMark;
