import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { use, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { confirmFooter } from '@plitzi/sdk-style/builder';
import ReadFailed from '@pmodules/App/components/ReadFailed';
import ViewPage from '@pmodules/App/components/ViewPage';
import ViewTabs from '@pmodules/App/components/ViewTabs';

import E2eRunView from './components/E2eRunView';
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

type Tab = 'journeys' | 'checks';

export type TestsProps = {
  /** The editor's own CSS for the canvas the journeys are played on. */
  externalStyle?: string;
};

const TABS: { id: Tab; label: string }[] = [
  { id: 'journeys', label: 'Journeys' },
  { id: 'checks', label: 'Element checks' }
];

/**
 * The space's own tests, kept in its document and held where it ships. Its flows — what a visitor does, end
 * to end — beside the page they are played on; its element checks — one element for a state, checked on every save.
 */
const Tests = ({ externalStyle = '' }: TestsProps) => {
  const { answer, isLoading, failed, refresh, save, runE2e } = useSpaceTests();
  const { mayTest } = useMayTest();
  const studio = use(TestStudioContext);
  // Read here, against the document being edited — as a snapshot reads them.
  const problems = useTestProblems(studio.tests, studio.flow);
  const { enter, leave, load, forgetStates } = studio;
  const { showDialog } = useModal();
  const [flat] = useBuilderStore('schema.flat');
  const [elementSelected] = useBuilderStore('elementSelected');
  // The tab last open, open again after a reload.
  const [storedTab, setTab] = useStorage<Tab>('builder-state.tests.tab', 'journeys');
  const tab: Tab = storedTab === 'checks' ? 'checks' : 'journeys';
  const [editing, setEditing] = useState<UnitTest>();
  const [serverRun, setServerRun] = useState<TSpaceRunE2eTestsMutation>();
  const [serverRunning, setServerRunning] = useState(false);
  const { play: serverPlay, settle: settleServerPlay } = useServerPlay();
  const [viewing, setViewing] = useState<string>();
  const elements = useMemo(() => elementOptions(flat), [flat]);
  const tests = useMemo(() => answer?.tests ?? { unit: [], e2e: [] }, [answer]);
  const unit = useMemo(() => tests.unit ?? [], [tests]);
  const selected =
    typeof elementSelected === 'string' && elementSelected ? elementSelected : (elements[0]?.value ?? '');

  // The area opens on the tests as the document has them, and closes with the view: the canvas, the preview and the
  // author's state put back as they were.
  const entered = useRef(false);
  useEffect(() => {
    if (!answer) {
      return;
    }

    if (entered.current) {
      load(answer.tests);
    } else {
      entered.current = true;
      enter(answer.tests);
    }
  }, [answer, enter, load]);
  // Left once, as the view closes — not each time `leave` is a new function: it changes with what it calls, and a flow
  // chosen changed it, so the flow was taken back off the canvas as soon as it was shown.
  const leaving = useRef(leave);
  leaving.current = leave;
  useEffect(() => () => leaving.current(), []);

  // What each tab holds that needs a look: the journeys' problems on Journeys, the element checks' and their misses on theirs.
  const needsLook: Record<Tab, number> = {
    journeys: testsNeedingLook(problems, 'e2e').length,
    checks: problemsOfKind(problems, 'unit').length + (answer?.unitFailed ?? 0)
  };
  const handleChecks = useCallback(() => setTab('checks'), [setTab]);
  const handleRunOnServer = useCallback(async () => {
    setServerRunning(true);
    // The last run's verdicts are not this one's — the server's or the canvas's: each row waits for what it says now.
    setServerRun(undefined);
    forgetStates();
    try {
      setServerRun(await runE2e());
    } finally {
      setServerRunning(false);
      settleServerPlay();
    }
  }, [forgetStates, runE2e, settleServerPlay]);
  const handlePlayAll = useCallback(() => setServerRun(undefined), []);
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
      const sure = await showDialog(
        <Modal.Header>
          <h4>Remove the check</h4>
        </Modal.Header>,
        <Modal.Body>
          <div className="px-3 py-2">
            <h4>“{title}” will no longer be checked from the next version on. Remove it?</h4>
          </div>
        </Modal.Body>,
        confirmFooter('Remove', true),
        { size: 'sm' }
      );
      if (sure) {
        await save(withUnitTest(studio.tests, undefined, id));
      }
    },
    [save, showDialog, studio.tests, unit]
  );
  const handleBack = useCallback(() => {
    setEditing(undefined);
    setViewing(undefined);
  }, []);

  const viewedResult = viewing ? serverRun?.results.find(result => result.id === viewing) : undefined;
  const viewedFlow = viewing ? studio.tests.e2e?.find(each => each.id === viewing) : undefined;
  if (failed) {
    return (
      <ViewPage title="Tests">
        <ReadFailed what="The tests" onRetry={refresh} />
      </ViewPage>
    );
  }

  if (viewedResult && viewedFlow) {
    return <E2eRunView test={viewedFlow} result={viewedResult} onBack={handleBack} />;
  }

  if (editing) {
    return <UnitTestForm test={editing} elements={elements} onSave={handleSaveUnit} onBack={handleBack} />;
  }

  return (
    <div className="flex min-h-0 grow flex-col">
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
          onSelect={setTab}
        />
      </div>
      {tab === 'journeys' ? (
        <TestsArea
          externalStyle={externalStyle}
          answer={answer}
          problems={problems}
          serverRun={serverRun}
          serverRunning={serverRunning}
          serverPlay={serverPlay}
          onRunOnServer={handleRunOnServer}
          onPlayAll={handlePlayAll}
          onViewServerRun={setViewing}
          onChecks={handleChecks}
        />
      ) : (
        <ViewPage
          className="gap-8"
          description="Check one element in a given situation: if it is shown, its text or its style. Checks run on every save, in an instant. As with journeys, they must pass before you save a version or publish."
        >
          {isLoading && <div className="text-ui-fg-subtle text-sm">Loading…</div>}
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
