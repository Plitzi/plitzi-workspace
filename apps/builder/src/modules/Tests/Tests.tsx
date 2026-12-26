import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { use, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { useConfirm } from '@plitzi/sdk-style/builder';
import ReadFailed from '@pmodules/App/components/ReadFailed';
import ViewPage from '@pmodules/App/components/ViewPage';
import ViewTabs from '@pmodules/App/components/ViewTabs';

import TestAccounts from './components/TestAccounts';
import TestsArea from './components/TestsArea';
import TestsSummary from './components/TestsSummary';
import UnitTestForm from './components/UnitTestForm';
import UnitTests from './components/UnitTests';
import { elementOptions, newUnitTest, problemsOfKind, testsNeedingLook, withUnitTest } from './helpers';
import useMayTest from './hooks/useMayTest';
import useServerPlay from './hooks/useServerPlay';
import useSpaceTests from './hooks/useSpaceTests';
import useTestProblems from './hooks/useTestProblems';
import TestStudioContext from './studio/TestStudioContext';

import type { UnitTest } from '@plitzi/sdk-shared';
import type { TSpaceRunE2eTestsMutation } from '@plitzi/sdk-shared/network';

type Tab = 'journeys' | 'checks' | 'accounts';

export type TestsProps = {
  /** The editor's own CSS for the canvas the journeys are played on. */
  externalStyle?: string;
};

const TABS: { id: Tab; label: string }[] = [
  { id: 'journeys', label: 'Tests' },
  { id: 'checks', label: 'Element checks' },
  { id: 'accounts', label: 'Test accounts' }
];

/**
 * The space's own tests, kept in its document and held where it ships: what a visitor does, end to end, played on the
 * page; and behind them the element checks — one element for a state, checked on every save — and the accounts a test
 * plays as.
 */
const Tests = ({ externalStyle = '' }: TestsProps) => {
  const { answer, failed, refresh, save, runE2e } = useSpaceTests();
  const { mayTest } = useMayTest();
  const studio = use(TestStudioContext);
  // Read here, against the document being edited — as a snapshot reads them.
  const problems = useTestProblems(studio.tests, studio.flow);
  const { enter, leave, load, forgetStates, report } = studio;
  const confirm = useConfirm();
  const [flat] = useBuilderStore('schema.flat');
  const [elementSelected] = useBuilderStore('elementSelected');
  // The tab last open, open again after a reload.
  const [storedTab, setTab] = useStorage<Tab>('builder-state.tests.tab', 'journeys');
  const tab: Tab = TABS.some(each => each.id === storedTab) ? storedTab : 'journeys';
  const [editing, setEditing] = useState<UnitTest>();
  const [serverRun, setServerRun] = useState<TSpaceRunE2eTestsMutation>();
  const [serverRunning, setServerRunning] = useState(false);
  const { play: serverPlay, settle: settleServerPlay } = useServerPlay();
  const elements = useMemo(() => elementOptions(flat), [flat]);
  const tests = useMemo(() => answer?.tests ?? { unit: [], e2e: [] }, [answer]);
  const unit = useMemo(() => tests.unit ?? [], [tests]);
  const selected =
    typeof elementSelected === 'string' && elementSelected ? elementSelected : (elements[0]?.value ?? '');

  // The area opens on the tests as the document has them, and closes with the view: the canvas, the preview and the
  // author's state put back as they were.
  // As an answer arrives, never as `enter` is a new function: it changes with the test open, and the answer from before a
  // save then took the test just saved off the list — and off the space, with the next one saved.
  const entered = useRef(false);
  const taking = useRef({ enter, load });
  taking.current = { enter, load };
  useEffect(() => {
    if (!answer) {
      return;
    }

    if (entered.current) {
      taking.current.load(answer.tests);
    } else {
      entered.current = true;
      taking.current.enter(answer.tests);
    }
  }, [answer]);
  // Saved from the studio, they are read again: how they stand is the server's to say.
  const answered = useRef(answer);
  answered.current = answer;
  useEffect(() => {
    if (entered.current && answered.current?.tests !== studio.tests) {
      void refresh();
    }
  }, [refresh, studio.tests]);
  // Left once, as the view closes — not each time `leave` is a new function: it changes with what it calls, and a flow
  // chosen changed it, so the flow was taken back off the canvas as soon as it was shown.
  const leaving = useRef(leave);
  leaving.current = leave;
  useEffect(() => () => leaving.current(), []);

  // What each tab holds that needs a look: the tests' problems, and the element checks' with those that fail.
  const needsLook: Record<Tab, number> = {
    journeys: testsNeedingLook(problems, 'e2e').length,
    checks: problemsOfKind(problems, 'unit').length + (answer?.unitFailed ?? 0),
    accounts: 0
  };
  const handleRunOnServer = useCallback(async () => {
    setServerRunning(true);
    // The last run's verdicts are not this one's — the server's or the canvas's: each row waits for what it says now.
    setServerRun(undefined);
    forgetStates();
    try {
      const run = await runE2e();
      setServerRun(run);
      report(run.results);
    } finally {
      setServerRunning(false);
      settleServerPlay();
    }
  }, [forgetStates, report, runE2e, settleServerPlay]);
  const handleSaveUnit = useCallback(
    async (test: UnitTest) => {
      const result = await save(withUnitTest(studio.tests, test, editing?.id ?? test.id));

      return result.ok ? undefined : result.problem;
    },
    [editing, save, studio.tests]
  );
  const handleAddUnit = useCallback(() => setEditing(newUnitTest(selected, unit)), [selected, unit]);
  const handleEditUnit = useCallback((id: string) => setEditing(unit.find(each => each.id === id)), [unit]);
  const handleRemoveUnit = useCallback(
    async (id: string) => {
      const title = unit.find(each => each.id === id)?.title || id;
      const sure = await confirm({
        title: `Delete the check “${title}”?`,
        body: 'It will no longer be checked from the next version on.',
        action: 'Delete'
      });
      if (sure) {
        await save(withUnitTest(studio.tests, undefined, id));
      }
    },
    [save, confirm, studio.tests, unit]
  );
  const { stop } = studio;
  const handleTab = useCallback(
    (next: Tab) => {
      // The page the tests are played on goes with their tab.
      stop();
      setTab(next);
    },
    [setTab, stop]
  );
  const handleBack = useCallback(() => {
    setEditing(undefined);
  }, []);

  const inStudio = tab === 'journeys' && (studio.flow !== undefined || studio.suite === 'page');
  if (failed) {
    return (
      <ViewPage title="Tests">
        <ReadFailed what="The tests" onRetry={refresh} />
      </ViewPage>
    );
  }

  // Nothing of the area until the tests are read and the one last open is: the empty list was drawn first, then theirs.
  if (!studio.active) {
    return (
      <p role="status" className="text-ui-fg-subtle flex grow items-center justify-center gap-2 text-sm">
        <i aria-hidden className="fa-solid fa-spinner fa-spin" />
        Loading the tests…
      </p>
    );
  }

  if (editing) {
    return <UnitTestForm test={editing} elements={elements} onSave={handleSaveUnit} onBack={handleBack} />;
  }

  return (
    <div className="flex min-h-0 grow flex-col">
      {/* A test open, or all of them playing, is the whole view: its way back is its own. */}
      {!inStudio && (
        <div className="w-fit max-w-full shrink-0 px-5 pt-4">
          <ViewTabs
            tabs={TABS.map(each => ({
              ...each,
              ...(needsLook[each.id] > 0
                ? {
                    mark: (
                      <i
                        role="img"
                        aria-label={`${String(needsLook[each.id])} to check`}
                        title={
                          needsLook[each.id] === 1
                            ? '1 test here needs attention'
                            : `${String(needsLook[each.id])} tests here need attention`
                        }
                        className="fa-solid fa-circle-exclamation text-xs text-amber-500"
                      />
                    )
                  }
                : {})
            }))}
            selected={tab}
            onSelect={handleTab}
          />
        </div>
      )}
      {tab === 'journeys' && (
        <TestsArea
          externalStyle={externalStyle}
          answer={answer}
          problems={problems}
          serverRun={serverRun}
          serverRunning={serverRunning}
          serverPlay={serverPlay}
          onRunOnServer={handleRunOnServer}
        />
      )}
      {tab === 'accounts' && (
        <ViewPage description="Signed-in visitors your tests can play as, to check a page for members or what a role sees.">
          <TestAccounts />
        </ViewPage>
      )}
      {tab === 'checks' && (
        <ViewPage
          className="gap-8"
          description="Check one element in a given situation: if it is shown, its text or its style. Checks run on every save, in an instant."
        >
          {answer && <TestsSummary answer={answer} problems={problems} />}
          <UnitTests
            readOnly={!mayTest}
            tests={unit}
            results={answer?.unit ?? []}
            problems={problems}
            onAdd={handleAddUnit}
            onEdit={handleEditUnit}
            onRemove={handleRemoveUnit}
          />
        </ViewPage>
      )}
    </div>
  );
};

export default Tests;
