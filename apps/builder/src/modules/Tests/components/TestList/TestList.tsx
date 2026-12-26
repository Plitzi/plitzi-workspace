import Button from '@plitzi/plitzi-ui/Button';
import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { use, useCallback, useMemo, useState } from 'react';

import { suggestedTests } from '@plitzi/sdk-authoring';
import { getPageFullPath } from '@plitzi/sdk-shared/navigation';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { useConfirm } from '@plitzi/sdk-style/builder';
import EmptyState from '@pmodules/App/components/EmptyState';
import Notice from '@pmodules/App/components/Notice';
import PanelSearch from '@pmodules/App/components/PanelSearch';
import ViewPage from '@pmodules/App/components/ViewPage';
import useSpaceEntitlements from '@pmodules/Space/hooks/useSpaceEntitlements';

import SuggestedTests from './components/SuggestedTests';
import TagFilter from './components/TagFilter';
import TestRow from './components/TestRow';
import { journeyMatches, problemsOfTest, standing, tagsOf } from '../../helpers';
import useMayTest from '../../hooks/useMayTest';
import { addressOf } from '../../studio/canvasPage';
import TestStudioContext from '../../studio/TestStudioContext';
import PlanUsage from '../PlanUsage';
import ServerPlayCard from '../ServerPlayCard';

import type { ServerPlay } from '../../hooks/useServerPlay';
import type { FlowState } from '../../studio/TestStudioContext';
import type { TSpaceRunE2eTestsMutation, TSpaceTests } from '@plitzi/sdk-shared/network';

export type TestListProps = {
  answer?: TSpaceTests;
  /** What is wrong with the tests as written, read against the document being edited. */
  problems: readonly string[];
  serverRun?: TSpaceRunE2eTestsMutation;
  /** This person's run on the server, under way. */
  serverRunning: boolean;
  /** The tests the server plays or last played, heard as they went — this person's run or anyone's. */
  serverPlay?: ServerPlay;
  onRunOnServer: () => void;
  /** The test whose steps are read under its row, if one's are. */
  expanded?: string;
  onExpand: (id: string) => void;
};

/** From how many tests on a search is worth its place. */
const SEARCHED = 8;

/**
 * The space's tests: how they stand in a line, one row each, and one thing to do first — record one. Under them, those
 * the space should have and has not.
 */
const TestList = ({
  answer,
  problems,
  serverRun,
  serverRunning,
  serverPlay,
  onRunOnServer,
  expanded,
  onExpand
}: TestListProps) => {
  const { tests, states, suite, start, adopt, select, remove, playAll, playListed, stopListed, stop } =
    use(TestStudioContext);
  const [[schema, href, currentPageId]] = useBuilderStore(['schema', 'navigation.href', 'navigation.currentPageId']);
  const { mayTest, why } = useMayTest();
  const { entitlements } = useSpaceEntitlements();
  const confirm = useConfirm();
  const [problem, setProblem] = useState<string>();
  // What the list is narrowed to: the tag kept through a reload — dropped once no test carries it — and the words
  // searched for, this visit's. Play all plays those it shows.
  const [storedTag, setStoredTag] = useStorage<string>('builder-state.tests.tag', '');
  const [query, setQuery] = useState('');

  const all = useMemo(() => tests.e2e ?? [], [tests]);
  const tags = useMemo(() => tagsOf(all), [all]);
  const tag = tags.some(each => each.tag === storedTag) ? storedTag : undefined;
  const narrowed = query.trim() !== '' || tag !== undefined;
  const shown = all.filter(each => journeyMatches(each, { query, ...(tag ? { tag } : {}) }));
  const suggested = useMemo(() => suggestedTests(schema, all), [all, schema]);
  const limit = entitlements?.journeysPerSpace ?? null;
  // At the plan's number a new test would be refused on saving: it is not offered. Those kept stay editable.
  const full = limit !== null && all.length >= limit;
  const more = entitlements?.moreJourneys;
  // One play at a time per space: while one is heard playing, the server would refuse another.
  const onServer = serverPlay && !serverPlay.ended ? serverPlay : undefined;
  const stateOf = (id: string): FlowState =>
    onServer
      ? (onServer.journeys[id] ?? { state: 'queued' })
      : (states[id] ?? serverPlay?.journeys[id] ?? { state: 'idle' });
  // Played from their rows: what would take the page from under them waits.
  const playing = suite === 'list';
  const summary = standing(all.map(each => stateOf(each.id)));
  const titleOf = (id: string) => all.find(each => each.id === id)?.title || id;

  const handleStart = useCallback(() => {
    // The page the builder is on, at its own address: the editor opens a page by its id too. One whose address takes a
    // part of it is opened at the one it is on.
    const own = currentPageId ? getPageFullPath(schema.flat, schema.pageFolders, currentPageId, true) : '/';
    start(/[:*]/.test(own) ? addressOf(href) : own);
  }, [currentPageId, href, schema.flat, schema.pageFolders, start]);

  const handlePlayAll = useCallback(
    () => playAll(narrowed ? shown.map(each => each.id) : undefined),
    [narrowed, playAll, shown]
  );

  const handleTag = useCallback((next: string | undefined) => setStoredTag(next ?? ''), [setStoredTag]);

  const handleRemove = useCallback(
    async (id: string) => {
      const sure = await confirm({
        title: `Delete the test “${all.find(each => each.id === id)?.title || id}”?`,
        body: 'It will no longer be played from the next version on.',
        action: 'Delete'
      });
      if (sure) {
        setProblem(await remove(id));
      }
    },
    [all, confirm, remove]
  );

  const recordButton = (
    <Button
      size="sm"
      iconPlacement="before"
      disabled={full || !mayTest || playing}
      title={full ? 'Your plan does not include more tests in this space' : 'Use the page: each thing you do is a step'}
      onClick={handleStart}
    >
      <Button.Icon icon="fa-solid fa-circle" />
      Record a test
    </Button>
  );

  return (
    <ViewPage
      description="What visitors do in your space, played step by step to see that it works."
      actions={
        all.length > 0 && (
          <>
            <Button
              size="sm"
              intent="secondary"
              border="none"
              disabled={serverRunning || onServer !== undefined || !mayTest || playing}
              title="Play them all in a browser of their own, as a visitor on another computer"
              onClick={onRunOnServer}
            >
              {serverRunning || onServer ? 'Playing on the server…' : 'Run on the server'}
            </Button>
            <Button
              size="sm"
              intent="secondary"
              iconPlacement="before"
              disabled={shown.length === 0}
              onClick={playing ? stop : handlePlayAll}
            >
              <Button.Icon icon={playing ? 'fa-solid fa-stop' : 'fa-solid fa-play'} />
              {playing ? 'Stop' : narrowed ? `Play ${String(shown.length)} shown` : 'Play all'}
            </Button>
            {recordButton}
          </>
        )
      }
    >
      {why && <Notice tone="caution">{why}</Notice>}
      {problem && <Notice tone="danger">{problem}</Notice>}
      {serverRun?.notRun && <Notice tone="caution">{serverRun.notRun}</Notice>}
      {full && entitlements && (
        <Notice tone="caution" link={more ? { label: 'See the plans', href: more.upgradeUrl } : undefined}>
          {`The ${entitlements.tierLabel} plan includes ${String(limit)} ${limit === 1 ? 'test' : 'tests'} per space. You can still play and edit the ones you have.${more ? ` ${more.requires} includes ${more.allows === null ? 'as many as you like' : String(more.allows)}.` : ''}`}
        </Notice>
      )}
      {onServer && <ServerPlayCard play={onServer} titleOf={titleOf} />}
      {all.length === 0 && (
        <EmptyState
          icon="fa-solid fa-route"
          title="No tests yet"
          description="Press Record and use your page as a visitor would. Each thing you do becomes a step, and you choose what must be true after it."
          action={recordButton}
        />
      )}
      {all.length > 0 && (
        <section aria-label="Tests" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <p role="status" className="text-ui-fg grow text-sm font-medium">
              {summary}
            </p>
            {(all.length >= SEARCHED || narrowed) && (
              <div className="w-64">
                <PanelSearch value={query} placeholder="Search tests" onChange={setQuery} />
              </div>
            )}
          </div>
          {tags.length > 0 && <TagFilter tags={tags} tag={tag} onTag={handleTag} />}
          <ol className="border-ui-line bg-ui-panel divide-ui-line flex flex-col divide-y overflow-hidden rounded-xl border">
            {shown.length === 0 && (
              <li className="text-ui-fg-subtle px-5 py-6 text-center text-sm">
                No matching tests. Clear the search, or choose All.
              </li>
            )}
            {shown.map(each => (
              <TestRow
                key={each.id}
                test={each}
                state={stateOf(each.id)}
                problems={problemsOfTest(problems, 'e2e', each.id)}
                removable={mayTest}
                expanded={expanded === each.id}
                onExpand={onExpand}
                playable={!serverRunning && !onServer}
                onPlay={playListed}
                onStop={stopListed}
                onOpen={select}
                onRemove={handleRemove}
              />
            ))}
          </ol>
        </section>
      )}
      {suggested.length > 0 && mayTest && !full && !narrowed && <SuggestedTests suggested={suggested} onOpen={adopt} />}
      <PlanUsage journeys={all.length} plays={serverRun?.serverPlays ?? answer?.serverPlays} />
    </ViewPage>
  );
};

export default TestList;
