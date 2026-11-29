import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import { useMemo, useState } from 'react';

import EmptyState from '@pmodules/App/components/EmptyState';
import FilterChips from '@pmodules/App/components/FilterChips';
import ViewPage from '@pmodules/App/components/ViewPage';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import ActionRow from './components/ActionRow';
import { filtersOf, matchesFilter } from './helpers';
import { healthOf, lastRunByAction } from '../../helpers';

import type { ActionFilter } from './helpers';
import type { SpaceAction } from '@plitzi/sdk-shared';

export type ActionListProps = {
  actions: SpaceAction[];
  onSelect: (identifier: string) => void;
  onRemove: (identifier: string) => void;
  onCreate: () => void;
};

const DESCRIPTION =
  'Work a page cannot do in the browser: charge a card, send an email, read a system only the server can reach. Each says what starts it, where it stands and when it last ran.';

/** How many of the newest runs the list reads to say when each action last ran. */
const RUNS_READ = 100;

/**
 * The space's actions as a list a person scans: each with what starts it, where it stands — to fix, failed last,
 * switched on or off — and when it last ran, narrowed by a word or by one of those states.
 */
const ActionList = ({ actions, onSelect, onRemove, onCreate }: ActionListProps) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ActionFilter>('all');
  const { data: events = [] } = useGraphQL('SpaceActionEvents', data => data?.SpaceActionEvents.edges, {
    pageSize: RUNS_READ
  });
  const lastRuns = useMemo(() => lastRunByAction(events), [events]);
  const health = useMemo(
    () => new Map(actions.map(action => [action.identifier, healthOf(action, lastRuns.get(action.identifier))])),
    [actions, lastRuns]
  );
  const filters = useMemo(() => filtersOf(actions, health), [actions, health]);
  const words = query.trim().toLowerCase();
  const shown = actions
    .filter(action => matchesFilter(action, health.get(action.identifier) ?? 'on', filter))
    .filter(action => words === '' || action.name.toLowerCase().includes(words))
    .sort((a, b) => a.name.localeCompare(b.name));

  const createButton = (
    <Button size="sm" onClick={onCreate} iconPlacement="before">
      <Button.Icon icon="fa-solid fa-plus" />
      New action
    </Button>
  );

  if (actions.length === 0) {
    return (
      <ViewPage title="Actions">
        <EmptyState
          icon="fa-solid fa-bolt"
          title="No server actions yet"
          description={DESCRIPTION}
          action={createButton}
        />
      </ViewPage>
    );
  }

  return (
    <ViewPage title="Actions" description={DESCRIPTION} actions={createButton}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-64">
          <Input size="sm" placeholder="Find an action" value={query} onChange={setQuery} aria-label="Find an action">
            <Input.Icon icon="fa-solid fa-magnifying-glass" />
          </Input>
        </div>
        <FilterChips label="Show" options={filters} value={filter} onChange={setFilter} />
      </div>
      <div className="border-ui-line bg-ui-panel @container overflow-hidden rounded-xl border">
        <div className="text-ui-fg-subtle hidden grid-cols-[minmax(0,1.6fr)_minmax(0,1.3fr)_9rem_7rem] gap-x-4 px-5 py-2.5 pr-14 text-xs font-medium @3xl:grid">
          <span>Action</span>
          <span>Starts</span>
          <span>Status</span>
          <span className="text-right">Last run</span>
        </div>
        <div className="divide-ui-line border-ui-line flex flex-col divide-y border-t">
          {shown.map(action => (
            <ActionRow
              key={action.identifier}
              action={action}
              health={health.get(action.identifier) ?? 'on'}
              lastRun={lastRuns.get(action.identifier)}
              onSelect={onSelect}
              onRemove={onRemove}
            />
          ))}
          {shown.length === 0 && (
            <span className="text-ui-fg-subtle px-5 py-6 text-sm">No action matches — try another word or filter.</span>
          )}
        </div>
      </div>
    </ViewPage>
  );
};

export default ActionList;
