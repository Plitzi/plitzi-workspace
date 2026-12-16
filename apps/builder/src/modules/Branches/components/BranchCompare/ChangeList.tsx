import clsx from 'clsx';
import { useCallback, useState } from 'react';

export type ChangeListProps = {
  /** What the branch changes against the draft, a line each, as the Activity says it. */
  lines: readonly string[];
  className?: string;
};

/**
 * Everything the branch changes, said a line each — closed to how many until asked: the outlined elements say where on
 * the page, this says what, the styles and variables that outline nothing too.
 */
const ChangeList = ({ lines, className }: ChangeListProps) => {
  const [open, setOpen] = useState(false);

  const handleToggle = useCallback(() => setOpen(was => !was), []);

  if (lines.length === 0) {
    return null;
  }

  return (
    <div className={clsx('text-ui-fg-muted flex min-w-0 flex-col gap-1 text-[11px]', className)}>
      <button
        type="button"
        aria-expanded={open}
        className="hover:text-ui-fg flex cursor-pointer items-center gap-1 self-start font-medium"
        onClick={handleToggle}
      >
        <i className={clsx('fa-solid text-[8px]', open ? 'fa-chevron-down' : 'fa-chevron-right')} aria-hidden />
        {lines.length === 1 ? 'What it changes: 1 change' : `What it changes: ${String(lines.length)} changes`}
      </button>
      {open && (
        <ul aria-label="What it changes" className="border-ui-line flex list-disc flex-col gap-0.5 border-l pl-5">
          {lines.map(line => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default ChangeList;
