import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import { use, useCallback, useMemo, useState } from 'react';

import { journeyStartWarnings } from '@plitzi/sdk-authoring';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { useConfirm } from '@plitzi/sdk-style/builder';
import Notice from '@pmodules/App/components/Notice';

import OfferedChecks from './components/OfferedChecks';
import PlayBar from './components/PlayBar';
import SaveActions from './components/SaveActions';
import StepList from './components/StepList';
import TestSettings from './components/TestSettings';
import {
  elementNameOf,
  elementOptions,
  emptyOf,
  flowProblemsOf,
  moved,
  outdatedText,
  stepKindOf,
  stepOf
} from '../../helpers';
import useMayTest from '../../hooks/useMayTest';
import { checkTitleOf, titleFrom } from '../../studio/sentences';
import TestStudioContext from '../../studio/TestStudioContext';
import StepKindSelect from '../StepKindSelect';
import StudioPane from '../StudioPane';

import type { E2eStep } from '@plitzi/sdk-shared';

export type TestViewProps = {
  externalStyle: string;
  /** What is wrong with the tests as written: the one open says its own, each where it is fixed. */
  problems: readonly string[];
};

const NO_STEPS: E2eStep[] = [];

/**
 * The test open: the page it is played on, and beside it what it does, step by step, in words. Pointing at a step lights
 * its element on the page; what is done on the page while it records is written here, with the checks it is worth.
 */
const TestView = ({ externalStyle, problems }: TestViewProps) => {
  const {
    flow,
    dirty,
    mode,
    paused,
    checking,
    offered,
    plays,
    pictures,
    looking,
    look,
    outcome,
    states,
    tests,
    edit,
    play,
    point,
    accept,
    close
  } = use(TestStudioContext);
  const [[flat, schema]] = useBuilderStore(['schema.flat', 'schema']);
  const { mayTest } = useMayTest();
  const confirm = useConfirm();
  const state = flow && states[flow.id];
  const [editing, setEditing] = useState<number>();
  const [refused, setRefused] = useState<string>();
  // Played by anyone; written only by whoever may write the tests — for the rest, every field reads as it is.
  const locked = mode !== 'idle' || checking || !mayTest;
  const steps = flow?.steps ?? NO_STEPS;

  const elements = useMemo(() => elementOptions(flat), [flat]);
  const nameOf = useCallback((target: string) => elementNameOf(flat, target), [flat]);
  const placed = useMemo(() => (flow ? flowProblemsOf(problems, flow.id) : undefined), [flow, problems]);
  // Where it starts that its visitor may not be: warned as it is chosen, never held against it — the door may be what
  // it checks.
  const startWarnings = useMemo(
    () =>
      flow
        ? journeyStartWarnings({ ...schema, tests }, [flow]).map(said => said.replace(/^journey "[^"]*": /, ''))
        : [],
    [flow, schema, tests]
  );
  const wrongStart = [...(placed?.page ?? []), ...(placed?.device ?? [])];
  // That it checks nothing yet is not held against a test being written: only once it is left so.
  const wrong = [...wrongStart, ...(mode === 'idle' && !checking && steps.length > 0 ? (placed?.other ?? []) : [])];

  const setSteps = useCallback((next: E2eStep[]) => flow && edit({ ...flow, steps: next }), [edit, flow]);

  const handleTitle = useCallback((title: string) => flow && edit({ ...flow, title }), [edit, flow]);

  const handleBack = useCallback(async () => {
    const sure =
      !dirty ||
      steps.length === 0 ||
      (await confirm({
        title: `Leave “${flow?.title || 'this test'}” without saving?`,
        body: 'Its unsaved changes will be lost.',
        action: 'Leave'
      }));
    if (sure) {
      close();
    }
  }, [close, confirm, dirty, flow?.title, steps.length]);

  const handlePlayTo = useCallback((index: number) => play({ until: index }), [play]);

  const handleDone = useCallback(
    (index: number, step: E2eStep) => {
      setSteps(steps.map((each, at) => (at === index ? step : each)));
      setEditing(undefined);
    },
    [setSteps, steps]
  );

  const handleMove = useCallback((index: number, by: number) => setSteps(moved(steps, index, by)), [setSteps, steps]);

  const handleRemove = useCallback(
    (index: number) => {
      setSteps(steps.filter((_, at) => at !== index));
      setEditing(undefined);
      point(undefined);
    },
    [point, setSteps, steps]
  );

  const handleAddByHand = useCallback(
    (kind: string) => {
      const spec = stepKindOf(kind);
      if (spec) {
        setSteps([...steps, stepOf(emptyOf(kind, spec, elements[0]?.value ?? '', tests.unit?.[0]?.id))]);
        setEditing(steps.length);
      }
    },
    [elements, setSteps, steps, tests.unit]
  );

  if (!flow) {
    return null;
  }

  return (
    <StudioPane externalStyle={externalStyle} label="Test">
      <header className="border-ui-line flex shrink-0 flex-col gap-2 border-b px-3 py-3">
        <div className="flex min-h-7 items-center justify-between gap-2">
          <Button
            size="xs"
            intent="secondary"
            border="none"
            className="text-ui-fg-subtle"
            iconPlacement="before"
            onClick={handleBack}
          >
            <Button.Icon icon="fa-solid fa-arrow-left" />
            All tests
          </Button>
          <SaveActions onSaved={setRefused} />
        </div>
        <Input
          size="sm"
          name="title"
          aria-label="What it checks"
          placeholder={
            titleFrom(steps, nameOf, checkTitleOf(tests.unit ?? [])) || 'What it checks, e.g. a visitor orders a loaf'
          }
          value={flow.title}
          disabled={!mayTest || mode === 'playing'}
          onChange={handleTitle}
        />
      </header>
      <TestSettings
        key={flow.id}
        test={flow}
        locked={locked}
        needsLook={wrongStart.length + startWarnings.length > 0}
      />
      <div className="flex min-h-0 grow flex-col gap-3 overflow-y-auto px-3 py-3">
        {checking && <Notice>Click something on the page, then choose what must be true of it.</Notice>}
        {!checking && mode === 'recording' && (
          <div role="status" className="flex items-center gap-2 text-sm font-medium text-red-700 dark:text-red-400">
            <span className="size-2 shrink-0 rounded-full bg-current motion-safe:animate-pulse" />
            Recording. Use the page as a visitor would.
          </div>
        )}
        {mode === 'playing' && paused && <Notice>Paused. The page shows the result of the last step.</Notice>}
        {state?.state === 'outdated' && <Notice tone="caution">{outdatedText(state.was)}</Notice>}
        {mode !== 'playing' && outcome && <Notice tone={outcome.ok ? 'success' : 'danger'}>{outcome.said}</Notice>}
        {refused && <Notice tone="danger">{refused}</Notice>}
        {wrong.map(said => (
          <Notice key={said} tone="caution">
            {said}
          </Notice>
        ))}
        {startWarnings.map(said => (
          <Notice key={said} tone="caution">
            {`${said.charAt(0).toUpperCase()}${said.slice(1)}`}
          </Notice>
        ))}
        {steps.length === 0 && mode === 'idle' && !checking && (
          <p className="text-ui-fg-subtle px-2 py-6 text-center text-sm">
            No steps yet. Press Record and use the page: each thing you do is written here.
          </p>
        )}
        {steps.length > 0 && (
          <StepList
            steps={steps}
            plays={plays}
            pictures={pictures}
            looking={looking}
            onLook={look}
            {...(placed ? { problems: placed.steps } : {})}
            editing={editing}
            locked={locked}
            nameOf={nameOf}
            elements={elements}
            onPoint={point}
            onPlayTo={handlePlayTo}
            onEdit={setEditing}
            onMove={handleMove}
            onRemove={handleRemove}
            onDone={handleDone}
          />
        )}
        {offered && offered.checks.length > 0 && (
          <OfferedChecks offered={offered} nameOf={nameOf} onAccept={accept} onPoint={point} />
        )}
        {!locked && (
          <StepKindSelect
            size="xs"
            name="add"
            value=""
            aria-label="Add a step by hand"
            placeholder="+ Add a step by hand…"
            onChange={handleAddByHand}
          />
        )}
      </div>
      <PlayBar />
    </StudioPane>
  );
};

export default TestView;
