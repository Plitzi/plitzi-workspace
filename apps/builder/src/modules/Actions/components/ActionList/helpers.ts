import { actionTriggers } from '@plitzi/sdk-shared/actions';

import { TRIGGER_TITLES } from '../../helpers';

import type { ActionHealth } from '../../helpers';
import type { SpaceAction } from '@plitzi/sdk-shared';
import type { FilterChipsOption } from '@pmodules/App/components/FilterChips';

/** `all`, `attention` (to fix, or failed last), `off`, or a kind of trigger (`trigger:webhook`). */
export type ActionFilter = 'all' | 'attention' | 'off' | `trigger:${string}`;

/** Each filter with how many it shows — only the kinds of trigger the space uses, and only states that hold any. */
export const filtersOf = (
  actions: readonly SpaceAction[],
  health: ReadonlyMap<string, ActionHealth>
): FilterChipsOption<ActionFilter>[] => {
  const attention = actions.filter(action => ['fix', 'failed'].includes(health.get(action.identifier) ?? 'on'));
  const off = actions.filter(action => health.get(action.identifier) === 'off');
  const kinds = [...new Set(actions.flatMap(action => actionTriggers(action.document).map(node => node.action)))];
  const filters: FilterChipsOption<ActionFilter>[] = [{ value: 'all', label: 'All', count: actions.length }];

  if (attention.length > 0) {
    filters.push({ value: 'attention', label: 'Needs a look', count: attention.length, attention: true });
  }

  kinds.forEach(kind =>
    filters.push({
      value: `trigger:${kind}`,
      label: TRIGGER_TITLES[kind] ?? kind,
      count: actions.filter(action => actionTriggers(action.document).some(node => node.action === kind)).length
    })
  );

  if (off.length > 0) {
    filters.push({ value: 'off', label: 'Off', count: off.length });
  }

  return filters;
};

export const matchesFilter = (action: SpaceAction, health: ActionHealth, filter: ActionFilter): boolean => {
  if (filter === 'all') {
    return true;
  }

  if (filter === 'attention') {
    return health === 'fix' || health === 'failed';
  }

  if (filter === 'off') {
    return health === 'off';
  }

  const kind = filter.slice('trigger:'.length);

  return actionTriggers(action.document).some(node => node.action === kind);
};
