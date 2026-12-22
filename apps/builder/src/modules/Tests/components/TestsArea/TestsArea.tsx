import Button from '@plitzi/plitzi-ui/Button';
import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import clsx from 'clsx';
import { use, useCallback, useMemo, useState } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { confirmFooter } from '@plitzi/sdk-style/builder';
import Notice from '@pmodules/App/components/Notice';
import StatTiles from '@pmodules/App/components/StatTiles';

import { journeyMatches, problemsOfKind, tagsOf, testsNeedingLook } from '../../helpers';
import useMayTest from '../../hooks/useMayTest';
import TestStudioContext from '../../studio/TestStudioContext';
import CanvasPane from '../CanvasPane';
import FlowList from '../FlowList';
import FlowPanel from '../FlowPanel';
import GateCard from '../GateCard';
import PlanUsage from '../PlanUsage';
import ServerPlayCard from '../ServerPlayCard';
import TestAccounts from '../TestAccounts';

import type { JourneyFilter } from '../../helpers';
import type { ServerPlay } from '../../hooks/useServerPlay';
import type { TSpaceRunE2eTestsMutation, TSpaceTests } from '@plitzi/sdk-shared/network';

export type TestsAreaProps = {
  externalStyle: string;
  answer?: TSpaceTests;
  /** What is wrong with the tests as written, read against the document being edited. */
  problems: readonly string[];
  serverRun?: TSpaceRunE2eTestsMutation;
  serverRunning: boolean;
  /** The journeys the server is playing now, heard as they play — this person's run or anyone's. */
  serverPlay?: ServerPlay;
  onRunOnServer: () => void;
  /** Playing them all on the canvas starts: the last run on the server is not what the rows say any more. */
  onPlayAll: () => void;
  onViewServerRun: (id: string) => void;
  onChecks: () => void;
};

/** Today in the builder's own words: the draft is what is played, on the day it is played (UTC). */
const today = (): string =>
  new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/**
 * The space's flows, played on its page: the page live on the left, the flows on the right — each with how it
 * went — and the flow chosen below, step by step. What is pressed on the right is played on the left; what is done on
 * the left, recorded, is written on the right. Above, where things stand: what is playing, and the numbers that count.
 */
const TestsArea = ({
  externalStyle,
  answer,
  problems,
  serverRun,
  serverRunning,
  serverPlay,
  onRunOnServer,
  onPlayAll,
  onViewServerRun,
  onChecks
}: TestsAreaProps) => {
  const studio = use(TestStudioContext);
  const { mayTest, why } = useMayTest();
  const { tests, flow, dirty, mode, playingAll, paused, checking, plays, states, log, playedMs, outcome } = studio;
  const { select, create, remove, playAll, stop } = studio;
  const { showDialog } = useModal();
  const [definition] = useBuilderStore('schema.definition');
  const [view, setView] = useState<'steps' | 'run'>('steps');
  const [problem, setProblem] = useState<string>();
  const spaceName = typeof definition.name === 'string' && definition.name ? definition.name : 'This space';

  const flows = useMemo(() => tests.e2e ?? [], [tests]);
  // What the list is narrowed to: the tag kept through a reload — dropped once no journey carries it — and the words
  // searched for, this visit's. Play all plays the journeys it shows.
  const [storedTag, setStoredTag] = useStorage<string>('builder-state.tests.tag', '');
  const [query, setQuery] = useState('');
  const tag = tagsOf(flows).some(each => each.tag === storedTag) ? storedTag : undefined;
  const filter = useMemo(() => ({ query, ...(tag ? { tag } : {}) }), [query, tag]);
  const narrowed = query.trim() !== '' || tag !== undefined;
  const shown = useMemo(() => flows.filter(each => journeyMatches(each, filter)), [filter, flows]);
  const handleFilter = useCallback(
    (next: JourneyFilter) => {
      setQuery(next.query);
      setStoredTag(next.tag ?? '');
    },
    [setStoredTag]
  );
  const passing = flows.filter(each => states[each.id]?.state === 'passed').length;
  const unitTotal = (answer?.unitPassed ?? 0) + (answer?.unitFailed ?? 0);
  // Numbers for what there is to count: four zeros and a "0 of 0 ready" took the page's room to say nothing.
  const counted = flows.length + unitTotal > 0;
  const running = plays.findIndex(each => each?.state === 'running' || each?.state === 'next');
  const playingFlow = flows.find(each => states[each.id]?.state === 'playing');
  // One play at a time per space: while one is heard playing, the server would refuse another.
  const onServer = serverPlay && !serverPlay.ended ? serverPlay : undefined;
  const titleOf = (id: string) => flows.find(each => each.id === id)?.title || id;

  const leaveUnsaved = useCallback(
    async () =>
      !dirty ||
      showDialog(
        <Modal.Header>
          <h4>Leave the journey without saving?</h4>
        </Modal.Header>,
        <Modal.Body>
          <div className="px-3 py-2">
            <h4>“{flow?.title || 'This journey'}” has unsaved changes. They will be lost if you leave.</h4>
          </div>
        </Modal.Body>,
        confirmFooter('Leave', true),
        { size: 'sm' }
      ),
    [dirty, flow?.title, showDialog]
  );
  const handleSelect = useCallback(
    async (id: string) => {
      if (await leaveUnsaved()) {
        setView('steps');
        select(id);
      }
    },
    [leaveUnsaved, select]
  );
  const handleCreate = useCallback(async () => {
    if (await leaveUnsaved()) {
      setView('steps');
      create(flow?.page ?? '/');
    }
  }, [create, flow?.page, leaveUnsaved]);
  const handleRemove = useCallback(
    async (id: string) => {
      const title = flows.find(each => each.id === id)?.title || id;
      const sure = await showDialog(
        <Modal.Header>
          <h4>Remove the journey</h4>
        </Modal.Header>,
        <Modal.Body>
          <div className="px-3 py-2">
            <h4>“{title}” will no longer be played from the next version on. Remove it?</h4>
          </div>
        </Modal.Body>,
        confirmFooter('Remove', true),
        { size: 'sm' }
      );
      if (sure) {
        setProblem(await remove(id));
      }
    },
    [flows, remove, showDialog]
  );
  const handlePlayAll = useCallback(() => {
    setView('run');
    onPlayAll();
    playAll(narrowed ? shown.map(each => each.id) : undefined);
  }, [narrowed, onPlayAll, playAll, shown]);

  // What is happening, in a line: the builder's own way of saying what a terminal would print.
  const now = checking
    ? 'Click what must be on the page. Its text becomes a check.'
    : mode === 'recording'
      ? `Recording “${flow?.title || 'a new journey'}”: each click and each thing typed on the page becomes a step.`
      : playingAll
        ? `Playing all journeys, one by one${playingFlow ? ` · “${playingFlow.title || playingFlow.id}”` : ''}`
        : mode === 'playing'
          ? `${paused ? 'Paused at' : 'Playing'} “${flow?.title || 'the journey'}” · step ${String(Math.max(running, 0) + 1)} of ${String(flow?.steps.length ?? 0)}`
          : outcome
            ? outcome.said
            : flows.length === 0
              ? 'No journeys to play yet. Press + next to the journeys to create the first one.'
              : 'Choose a journey to see it on the page, or play them all.';

  return (
    <div className="flex min-h-0 grow flex-col gap-4 overflow-hidden px-5 py-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="flex min-w-0 items-center gap-2 text-sm">
          <span className="text-ui-fg font-semibold">{spaceName}</span>
          <i className="fa-solid fa-chevron-right text-ui-fg-subtle text-[9px]" />
          <span
            className={clsx('flex min-w-0 items-center gap-2 truncate', {
              'text-ui-fg': mode === 'idle' && !checking,
              'text-primary-700 dark:text-primary-200': mode === 'playing',
              'text-red-600 dark:text-red-400': mode === 'recording' || checking
            })}
          >
            {(mode !== 'idle' || checking) && (
              <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-current" />
            )}
            <span className="truncate">{now}</span>
          </span>
        </div>
        <span className="text-ui-fg-subtle ml-auto text-xs">Draft · {today()}</span>
        <Button
          size="sm"
          intent="secondary"
          disabled={serverRunning || onServer !== undefined || flows.length === 0 || !mayTest}
          onClick={onRunOnServer}
        >
          {serverRunning || onServer ? 'Playing on the server…' : 'Run on the server'}
        </Button>
        {/* Every flow played in turn is stopped where it was started: the rest are said as stopped. */}
        {playingAll ? (
          <Button iconPlacement="before" size="sm" intent="secondary" title="Stop playing the journeys" onClick={stop}>
            <Button.Icon icon="fa-solid fa-stop" />
            Stop
          </Button>
        ) : (
          <Button
            iconPlacement="before"
            size="sm"
            disabled={mode !== 'idle' || shown.length === 0}
            onClick={handlePlayAll}
          >
            <Button.Icon icon="fa-solid fa-play" />
            {narrowed ? `Play ${String(shown.length)} shown` : 'Play all'}
          </Button>
        )}
      </div>
      {counted && (
        <StatTiles
          className="shrink-0"
          tiles={[
            {
              value: String(passing),
              of: `/${String(flows.length)}`,
              label: 'Journeys pass',
              ...(flows.some(each => states[each.id]?.state === 'failed')
                ? { tone: 'danger' as const }
                : passing > 0 && passing === flows.length
                  ? { tone: 'success' as const }
                  : {})
            },
            { value: String(log.length), label: 'Steps played' },
            {
              value: String(answer?.unitPassed ?? 0),
              of: `/${String(unitTotal)}`,
              label: 'Element checks pass',
              ...(answer && answer.unitFailed > 0 ? { tone: 'danger' as const } : {})
            },
            {
              value: playedMs === undefined ? '—' : (playedMs / 1000).toFixed(1),
              ...(playedMs === undefined ? {} : { of: ' s' }),
              label: 'Last play'
            }
          ]}
        />
      )}
      {/* The page and the flow chosen, one above the other; the flows beside them, the whole height. */}
      <div className="flex min-h-0 grow gap-4">
        <div className="flex min-w-0 grow flex-col gap-4">
          <CanvasPane externalStyle={externalStyle} />
          <FlowPanel problems={problems} view={view} onView={setView} onSaved={setProblem} />
        </div>
        <div className="flex min-h-0 w-96 shrink-0 flex-col gap-3 overflow-y-auto">
          <FlowList
            serverRun={serverRun}
            serverPlay={onServer}
            problems={problems}
            onSelect={handleSelect}
            onCreate={handleCreate}
            onRemove={handleRemove}
            onViewServerRun={onViewServerRun}
            filter={filter}
            onFilter={handleFilter}
          />
          <TestAccounts />
          {why && <Notice tone="caution">{why}</Notice>}
          {onServer && <ServerPlayCard play={onServer} titleOf={titleOf} />}
          {serverRun?.notRun && <Notice tone="caution">{serverRun.notRun}</Notice>}
          <PlanUsage
            journeys={flow && !flows.some(each => each.id === flow.id) ? flows.length + 1 : flows.length}
            plays={serverRun?.serverPlays ?? answer?.serverPlays}
          />
          <GateCard
            ready={passing + (answer?.unitPassed ?? 0)}
            total={flows.length + unitTotal}
            flowsNeedLook={testsNeedingLook(problems, 'e2e')}
            checksNeedLook={problemsOfKind(problems, 'unit').length + (answer?.unitFailed ?? 0)}
            onChecks={onChecks}
            onShowFlow={handleSelect}
          />
          {problem && <p className="text-xs text-red-600 dark:text-red-400">{problem}</p>}
        </div>
      </div>
    </div>
  );
};

export default TestsArea;
