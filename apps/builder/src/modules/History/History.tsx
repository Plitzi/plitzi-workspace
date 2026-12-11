import Button from '@plitzi/plitzi-ui/Button';
import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import Select from '@plitzi/plitzi-ui/Select';
import clsx from 'clsx';
import { Fragment, use, useCallback, useEffect, useMemo, useState } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import EmptyState from '@pmodules/App/components/EmptyState';
import FilterChips from '@pmodules/App/components/FilterChips';

import ActivityCompactContext from './ActivityCompactContext';
import ActivityFocusContext from './ActivityFocusContext';
import ActivityRefreshContext from './ActivityRefreshContext';
import ActivityEventRow from './components/ActivityEventRow';
import ChangeGroup from './components/ChangeGroup';
import SnapshotMarker from './components/SnapshotMarker';
import {
  activityRows,
  emptyDescription,
  KIND_FILTERS,
  MUTED,
  ORIGIN_FILTERS,
  originFilterLabel,
  peopleOf,
  placeSnapshots,
  rowKey
} from './helpers';
import useSpaceActivity from './hooks/useSpaceActivity';

import type { SpaceActivityFilter, SpaceActivityKind } from '@plitzi/sdk-shared/activity';
import type { ChangeAuthor, ChangeOrigin } from '@plitzi/sdk-shared/history';
import type { ChangeEvent } from 'react';

/**
 * The space's activity, in the builder's sidebar: every save of its draft by whoever made it — a person, an agent, the
 * autofix — what it published and deployed, and the actions that failed, newest first, with the published revisions
 * marked where they fall. Read-only: it answers "what happened, who did it and what exactly", and never writes back.
 */
const History = () => {
  const [elementSelected] = useBuilderStore('elementSelected');
  const [kind, setKind] = useState<'' | SpaceActivityKind>('');
  const [origin, setOrigin] = useState<'' | ChangeOrigin>('');
  const [person, setPerson] = useState<number | undefined>();
  const [onlySelected, setOnlySelected] = useState(false);
  // The date is kept when the box is ticked: the markers come with the data, which is refetched when a filter moves.
  const [since, setSince] = useState<number | undefined>();
  const [people, setPeople] = useState<ChangeAuthor[]>([]);
  const { focus } = use(ActivityFocusContext);
  const [compact = false, setCompact] = useStorage<boolean>('builder-state.activity.compact', false);
  // What a comment thread asked for: its element's changes since it was written, until the person clears it.
  const [focused, setFocused] = useState<{ entityId: string; since: number; label: string } | undefined>();

  useEffect(() => {
    if (!focus) {
      return;
    }

    setKind('change');
    setOrigin('');
    setPerson(undefined);
    setOnlySelected(false);
    setSince(undefined);
    setFocused({ entityId: focus.entityId, since: focus.since, label: focus.label });
    // Answered once per request: the filters the person moves afterwards are theirs.
  }, [focus]);

  const filter = useMemo<SpaceActivityFilter>(
    () => ({
      ...(kind ? { kinds: [kind] } : {}),
      ...(origin ? { origin } : {}),
      ...(person !== undefined ? { userId: person } : {}),
      ...(onlySelected && elementSelected ? { entityId: elementSelected } : {}),
      ...(since !== undefined ? { since } : {}),
      ...(focused ? { entityId: focused.entityId, since: focused.since } : {})
    }),
    [elementSelected, focused, kind, onlySelected, origin, person, since]
  );
  const filtered = Object.keys(filter).length > 0;
  const { items, snapshots, complete, loading, error, loadMore, refresh } = useSpaceActivity(filter);
  const rows = useMemo(() => placeSnapshots(activityRows(items), snapshots, complete), [complete, items, snapshots]);
  const latestSnapshot = snapshots.at(0);

  // Everyone read so far stays on offer while a filter narrows the rows that named them.
  useEffect(() => setPeople(known => peopleOf(items, known)), [items]);

  const handleKind = useCallback(
    (value: string) => setKind(KIND_FILTERS.find(candidate => candidate.value === value)?.value ?? ''),
    []
  );

  const handleOrigin = useCallback(
    (value: string) => setOrigin(ORIGIN_FILTERS.find(candidate => candidate === value) ?? ''),
    []
  );

  const handlePerson = useCallback(
    (value: string) => setPerson(people.find(candidate => String(candidate.userId) === value)?.userId ?? undefined),
    [people]
  );

  const handleOnlySelected = useCallback((e: ChangeEvent<HTMLInputElement>) => setOnlySelected(e.target.checked), []);

  const handleSince = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => setSince(e.target.checked ? latestSnapshot?.publishedAt : undefined),
    [latestSnapshot]
  );

  const handleClearFocus = useCallback(() => setFocused(undefined), []);

  const handleCompact = useCallback(() => setCompact(!compact), [compact, setCompact]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-ui-line flex flex-col gap-2 border-b p-2">
        {focused && (
          <span className="bg-primary-50 dark:bg-primary-400/10 text-ui-fg flex items-center gap-2 rounded px-2 py-1.5 text-xs">
            <span className="min-w-0 grow">
              Changes to <span className="font-medium">“{focused.label}”</span> since the comment
            </span>
            <button
              type="button"
              className="text-ui-fg-subtle hover:text-ui-fg cursor-pointer"
              onClick={handleClearFocus}
            >
              Clear
            </button>
          </span>
        )}
        <FilterChips label="Show" options={KIND_FILTERS} value={kind} onChange={handleKind} />
        <div className="flex items-end gap-2">
          <Select value={origin} label="Made by" onChange={handleOrigin} size="xs" className="min-w-0 grow">
            {ORIGIN_FILTERS.map(candidate => (
              <option key={candidate || 'anyone'} value={candidate}>
                {originFilterLabel(candidate)}
              </option>
            ))}
          </Select>
          <Select
            value={person === undefined ? '' : String(person)}
            label="Person"
            onChange={handlePerson}
            size="xs"
            className="min-w-0 grow"
          >
            <option value="">Anyone</option>
            {people.map(candidate => (
              <option key={candidate.userId} value={String(candidate.userId)}>
                {candidate.name}
              </option>
            ))}
          </Select>
          <Button
            size="xs"
            intent={compact ? undefined : 'secondary'}
            title={compact ? 'Show each row in full' : 'One line a row'}
            aria-label="Compact rows"
            aria-pressed={compact}
            onClick={handleCompact}
          >
            <i className="fa-solid fa-bars-staggered" />
          </Button>
          <Button size="xs" title="Read the activity again" onClick={refresh}>
            <i className="fa-solid fa-rotate" />
          </Button>
        </div>
        <Checkbox
          size="xs"
          label="Only the selected element"
          checked={onlySelected}
          disabled={!elementSelected}
          onChange={handleOnlySelected}
        />
        <Checkbox
          size="xs"
          label="Since the last snapshot"
          checked={since !== undefined}
          disabled={!latestSnapshot && since === undefined}
          onChange={handleSince}
        />
      </div>
      <div className="flex min-h-0 grow flex-col overflow-y-auto">
        {rows.length > 0 && (
          <ActivityCompactContext value={compact}>
            <ActivityRefreshContext value={refresh}>
              <ul className="flex flex-col">
                {rows.map(row => (
                  <Fragment key={rowKey(row)}>
                    {row.type === 'group' && <ChangeGroup group={row.group} />}
                    {row.type === 'event' && <ActivityEventRow event={row.event} />}
                    {row.type === 'snapshot' && <SnapshotMarker snapshot={row.snapshot} />}
                  </Fragment>
                ))}
              </ul>
            </ActivityRefreshContext>
          </ActivityCompactContext>
        )}
        {error && <p className="p-3 text-xs text-red-600 dark:text-red-400">The activity could not be read.</p>}
        {!error && loading && <p className={clsx('p-3 text-xs', MUTED)}>Loading…</p>}
        {!error && !loading && rows.length === 0 && (
          <EmptyState
            size="panel"
            icon="fa-solid fa-clock-rotate-left"
            title={filtered ? 'Nothing matches these filters' : 'Nothing recorded yet'}
            description={emptyDescription(filter)}
          />
        )}
        {!error && !loading && !complete && (
          <div className="p-2">
            <Button size="xs" className="w-full" onClick={loadMore}>
              Older activity
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default History;
