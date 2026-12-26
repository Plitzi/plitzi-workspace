import clsx from 'clsx';

import { standingLine } from '@plitzi/sdk-shared/spaceTests';

import { BADGE } from './helpers';

import type { TestsStanding } from '@plitzi/sdk-shared/spaceTests';

export type TestsStandingBadgeProps = { standing: TestsStanding | undefined };

/** How a version's tests came out, beside its name: nothing for one with no tests, or saved before they were noted. */
const TestsStandingBadge = ({ standing }: TestsStandingBadgeProps) => {
  const badge = standing && BADGE[standing.state];
  if (!badge) {
    return null;
  }

  return (
    <span
      title={standingLine(standing)}
      className={clsx(
        'flex shrink-0 items-center gap-1 rounded-full px-1.5 text-[11px] font-semibold whitespace-nowrap',
        badge.tone
      )}
    >
      <i aria-hidden className={clsx(badge.icon, 'text-[9px]')} />
      {badge.words}
    </span>
  );
};

export default TestsStandingBadge;
