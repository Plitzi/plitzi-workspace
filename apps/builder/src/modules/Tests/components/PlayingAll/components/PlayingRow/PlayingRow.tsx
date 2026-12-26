import clsx from 'clsx';
import { useCallback, useEffect, useRef } from 'react';

import StatusBadge from '@pmodules/App/components/StatusBadge';

import { statusOf } from '../../../../helpers';
import TestSteps from '../../../TestSteps';

import type { FlowState } from '../../../../studio/TestStudioContext';
import type { E2eTest } from '@plitzi/sdk-shared';

export type PlayingRowProps = {
  test: E2eTest;
  state: FlowState;
  /** Whether its steps are read under it. */
  expanded: boolean;
  /** Whether the list follows the test being played — not while the person reads the steps of one. */
  followed: boolean;
  onExpand: (id: string) => void;
};

/** A test of those played in turn: how it goes, and its steps under it once pressed. */
const PlayingRow = ({ test, state, expanded, followed, onExpand }: PlayingRowProps) => {
  const row = useRef<HTMLLIElement>(null);
  const { tone, label } = statusOf(state, test.steps.length);
  const handleExpand = useCallback(() => onExpand(test.id), [onExpand, test.id]);

  const reached = followed && state.state === 'playing';
  useEffect(() => {
    if (reached) {
      row.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }, [reached]);

  return (
    <li ref={row}>
      <button
        type="button"
        aria-expanded={expanded}
        title={expanded ? 'Hide its steps' : 'See its steps'}
        className="hover:bg-ui-hover flex w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left"
        onClick={handleExpand}
      >
        <i
          aria-hidden
          className={clsx('fa-solid fa-chevron-right text-ui-fg-subtle text-[11px] transition-transform', {
            'rotate-90': expanded
          })}
        />
        <span title={test.title || test.id} className="text-ui-fg min-w-0 grow truncate text-sm">
          {test.title || test.id}
        </span>
        <StatusBadge tone={tone}>{label}</StatusBadge>
      </button>
      {expanded && (
        <div className="px-3 pb-3">
          <TestSteps test={test} followed={reached} />
        </div>
      )}
    </li>
  );
};

export default PlayingRow;
