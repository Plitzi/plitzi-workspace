import { use, useMemo } from 'react';

import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import ActionsContext from './ActionsContext';
import { healthOf, lastRunByAction, NEEDS_LOOK } from './helpers';

/** How many of the newest runs are read to say how each action last went — the same page the list reads. */
export const ACTION_RUNS_READ = 100;

/**
 * How many of the space's actions ask for a look — one that would not save, failed last or is warned of — and whether
 * any is broken: what a menu marks beside Actions, so a warning is never found only by opening the action.
 */
const useActionsAttention = (enabled = true): { count: number; broken: boolean } => {
  const { actions } = use(ActionsContext);
  const { data: events = [] } = useGraphQL(
    enabled ? 'SpaceActionEvents' : null,
    data => data?.SpaceActionEvents.edges,
    {
      pageSize: ACTION_RUNS_READ
    }
  );

  return useMemo(() => {
    const lastRuns = lastRunByAction(events);
    const health = Object.values(actions).map(action => healthOf(action, lastRuns.get(action.identifier)));

    return { count: health.filter(each => NEEDS_LOOK.includes(each)).length, broken: health.includes('fix') };
  }, [actions, events]);
};

export default useActionsAttention;
