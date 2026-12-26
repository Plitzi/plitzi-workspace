import clsx from 'clsx';

import type { StepPlay } from '../../studio/TestStudioContext';

export type StepMarkProps = {
  index: number;
  play?: StepPlay;
  /** Whether the step checks something, rather than does it. */
  check: boolean;
};

/** How a step went — or, until it is played, its number. */
const StepMark = ({ index, play, check }: StepMarkProps) => {
  if (play?.state === 'running') {
    return <i className="fa-solid fa-spinner fa-spin text-primary-text text-xs" title="Playing" />;
  }

  if (play?.state === 'passed') {
    return <i className="fa-solid fa-check text-xs text-emerald-700 dark:text-emerald-400" title="Passed" />;
  }

  if (play?.state === 'failed') {
    return <i className="fa-solid fa-xmark text-xs text-red-600 dark:text-red-400" title="Failed" />;
  }

  return (
    <span
      className={clsx('font-mono text-[11px]', {
        'text-emerald-700 dark:text-emerald-400': check && play === undefined,
        'text-ui-fg-subtle': !check || play !== undefined
      })}
    >
      {index + 1}
    </span>
  );
};

export default StepMark;
