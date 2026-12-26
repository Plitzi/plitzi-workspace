import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { use, useCallback, useMemo, useRef, useState } from 'react';

import { isExpectation, runE2eTest } from '@plitzi/sdk-authoring';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { SPACE_THEME_AREA, useTheme } from '@plitzi/sdk-shared/theme/react';
import AppContext from '@pmodules/App/AppContext';

import { canvasRun, deviceOf, documentOf, shownFromFirstStep, toneOf } from './flowPlay';
import { takePicture } from './pagePicture';
import { picturesOf, withPicture } from './pictures';
import { checkTitleOf, stepElementOf, titleFrom } from './sentences';
import { clearSpotlight, spotlight } from './spotlight';
import { STEP_DELAY_MS, stepDelayOf } from './stepDelay';
import { withStep } from './stepOfEvent';
import TestStudioContext from './TestStudioContext';
import usePlays from './usePlays';
import useStudioCanvas from './useStudioCanvas';
import useVisitorSlate from './useVisitorSlate';
import { elementNameOf, newE2eTest, withE2eTest } from '../helpers';
import useSaveSpaceTests from '../hooks/useSaveSpaceTests';

import type { PlayHooks } from './flowPlay';
import type { PagePicture } from './pagePicture';
import type { Pictures } from './pictures';
import type { OfferedChecks, StudioMode, TestStudioValue } from './TestStudioContext';
import type { PlayOptions } from './usePlays';
import type { VisitorSlate } from './useVisitorSlate';
import type { E2eResult } from '@plitzi/sdk-authoring';
import type { E2eExpectation, E2eStep, E2eTest, SpaceTests } from '@plitzi/sdk-shared';
import type { ReactNode } from 'react';

const TestStudioProvider = ({ children }: { children: ReactNode }) => {
  const { previewMode, setPreviewMode, displayMode, setDisplayMode } = use(AppContext);
  const { setTheme } = useTheme(SPACE_THEME_AREA);
  const [[navigate, flat, definition]] = useBuilderStore(['navigation.navigate', 'schema.flat', 'schema.definition']);
  const visitor = useVisitorSlate();
  const [schema] = useBuilderStore('schema');
  const store = useSaveSpaceTests();
  // The person's own, kept as the builder keeps its other preferences.
  const [storedDelay, setStoredDelay] = useStorage<number>('builder-state.tests.stepPause', STEP_DELAY_MS);
  const stepDelay = stepDelayOf(storedDelay);
  const delayRef = useRef(stepDelay);
  delayRef.current = stepDelay;
  // The test open in this space, open again when the area is — a reload included; none once back to the list.
  const spaceKey = typeof definition.permanentUrl === 'string' ? definition.permanentUrl : '';
  const [lastFlow, setLastFlow] = useStorage<string>(`builder-state.tests.flow.${spaceKey}`, '');

  const [active, setActive] = useState(false);
  const [tests, setTests] = useState<SpaceTests>({});
  const [flow, setFlow] = useState<E2eTest>();
  const [dirty, setDirty] = useState(false);
  const [mode, setMode] = useState<StudioMode>('idle');
  const [checking, setChecking] = useState(false);
  const [offered, setOffered] = useState<OfferedChecks>();
  const [allPictures, setAllPictures] = useState<Pictures>({});
  const [looking, look] = useState<number>();

  const flowRef = useRef<E2eTest | undefined>(undefined);
  const testsRef = useRef<SpaceTests>({});
  // The id the test open is saved under: none for one not saved yet.
  const savedId = useRef<string | undefined>(undefined);
  const dirtyRef = useRef(false);
  // What the builder was before the area opened — the author's state, preview, device — put back when it closes.
  const before = useRef<{ visitor: VisitorSlate; preview: boolean; device: typeof displayMode } | undefined>(undefined);
  const flatRef = useRef(flat);
  flatRef.current = flat;
  // The document as edited, for the element checks a test holds — read when it plays, not a reason to play again.
  const schemaRef = useRef(schema);
  schemaRef.current = schema;
  const canvas = useRef<HTMLIFrameElement | null>(null);

  const setStepDelay = useCallback((ms: number) => setStoredDelay(stepDelayOf(ms)), [setStoredDelay]);

  // The document as the area holds it: its tests as they stand here, saved or not — what a test opens and plays against.
  const spaceNow = useCallback(() => ({ ...schemaRef.current, tests: testsRef.current }), []);

  const { canvasKey, settling, conceal, freshCanvas, pageOn, showVisitor, openOnCanvas, attach } = useStudioCanvas({
    canvas,
    navigate,
    setDisplayMode,
    space: spaceNow,
    wipe: visitor.wipe
  });

  /**
   * One test played on a fresh canvas, as a new visitor: the state empty, the page drawn again — and none of the
   * editor's session, as the server plays it (`journeyOnCanvas`): a guest, or the test's own account (`as`).
   */
  const playOnCanvas = useCallback(
    async (played: E2eTest, hooks: PlayHooks): Promise<E2eResult> => {
      // Laid before the page is drawn, and left as the play leaves it: what the canvas shows after is where it ended.
      showVisitor(played);
      // Out of sight until its first step: what the page does as it opens is none of the test's.
      const shown = conceal();
      // Its device first, then the page drawn anew in it: the canvas the run holds is the one it plays on.
      setDisplayMode(deviceOf(played.width));
      const iframe = await freshCanvas().catch((error: unknown) => {
        shown.reveal();
        throw error;
      });
      // A test that says nothing of the scheme plays on the canvas as it is: the person's choice is not overridden.
      const page = pageOn(iframe, scheme => {
        if (played.scheme) {
          setTheme(scheme);
        }
      });

      // Its element checks as they stand in the area, saved or not.
      return runE2eTest(page, played, canvasRun(played, shownFromFirstStep(hooks, shown.reveal), spaceNow())).finally(
        shown.reveal
      );
    },
    [conceal, freshCanvas, pageOn, setDisplayMode, setTheme, showVisitor, spaceNow]
  );

  const picture = useCallback(
    (test: E2eTest, index: number, taken: PagePicture) =>
      setAllPictures(current => withPicture(current, test, index, taken)),
    []
  );

  const {
    suite,
    paused,
    plays,
    states,
    stepPlays,
    outcome,
    atEnd,
    setOutcome,
    show,
    forget,
    forgetStates,
    report,
    play: playSteps,
    playAll,
    playListed,
    stopListed,
    pause,
    resume,
    next,
    stop
  } = usePlays({ canvas, playOnCanvas, flow: flowRef, tests: testsRef, delay: delayRef, setMode, picture });

  // A test the canvas could not show, said where its outcome is.
  const sayOpened = useCallback(
    (problem: string | undefined) => problem && setOutcome({ ok: false, said: problem }),
    [setOutcome]
  );

  const play = useCallback(
    (options?: PlayOptions) => {
      look(undefined);
      playSteps(options);
    },
    [playSteps]
  );

  const setOpen = useCallback((next: E2eTest | undefined) => {
    flowRef.current = next;
    look(undefined);
    setFlow(next);
  }, []);

  const setChanged = useCallback((changed: boolean) => {
    dirtyRef.current = changed;
    setDirty(changed);
  }, []);

  const setList = useCallback((next: SpaceTests) => {
    testsRef.current = next;
    setTests(next);
  }, []);

  /** Neither recording nor picking: nothing proposed, nothing lit. */
  const rest = useCallback(() => {
    setMode('idle');
    setChecking(false);
    setOffered(undefined);
    look(undefined);
    clearSpotlight(documentOf(canvas));
  }, []);

  const open = useCallback(
    (opened: E2eTest | undefined, saved: string | undefined) => {
      stop();
      rest();
      savedId.current = saved;
      setOpen(opened);
      setChanged(saved === undefined && opened !== undefined);
      show(opened);
      setLastFlow(saved ?? '');
      void openOnCanvas(opened).then(sayOpened);
    },
    [openOnCanvas, rest, sayOpened, setChanged, setLastFlow, setOpen, show, stop]
  );

  const enter = useCallback(
    (entered: SpaceTests) => {
      if (!before.current) {
        before.current = { visitor: visitor.read(), preview: previewMode, device: displayMode };
      }

      setPreviewMode(true);
      setActive(true);
      setList(entered);
      forgetStates();
      const last = entered.e2e?.find(each => each.id === lastFlow);
      open(last, last?.id);
    },
    [displayMode, forgetStates, lastFlow, open, previewMode, setList, setPreviewMode, visitor]
  );

  const leave = useCallback(() => {
    stop();
    rest();
    void openOnCanvas(undefined).then(sayOpened);
    setActive(false);
    setOpen(undefined);
    const kept = before.current;
    before.current = undefined;
    if (kept) {
      visitor.put(kept.visitor);
      setPreviewMode(kept.preview);
      setDisplayMode(kept.device);
    }
  }, [openOnCanvas, rest, sayOpened, setDisplayMode, setOpen, setPreviewMode, stop, visitor]);

  const load = useCallback(
    (loaded: SpaceTests) => {
      setList(loaded);
      if (!dirtyRef.current && savedId.current !== undefined) {
        const again = loaded.e2e?.find(each => each.id === savedId.current);
        if (again) {
          setOpen(again);
        }
      }
    },
    [setList, setOpen]
  );

  const select = useCallback(
    (id: string) => {
      const chosen = testsRef.current.e2e?.find(each => each.id === id);
      if (chosen) {
        open(chosen, id);
      }
    },
    [open]
  );

  const close = useCallback(() => open(undefined, undefined), [open]);

  const start = useCallback(
    (page: string) => {
      open(newE2eTest(page, testsRef.current.e2e ?? []), undefined);
      setMode('recording');
    },
    [open]
  );

  const adopt = useCallback((test: E2eTest) => open(test, undefined), [open]);

  const edit = useCallback(
    (next: E2eTest) => {
      const was = flowRef.current;
      setOpen(next);
      setChanged(true);
      if (!was || next.steps !== was.steps || next.given !== was.given) {
        forget(next.id);
        atEnd.current = next.steps.length === 0;
      }

      // Opened again where what it opens on changed: its page, its device, or who it plays as.
      if (was && (next.width !== was.width || next.page !== was.page || next.as !== was.as)) {
        forget(next.id);
        atEnd.current = next.steps.length === 0;
        void openOnCanvas(next).then(sayOpened);
      }
    },
    [atEnd, forget, openOnCanvas, sayOpened, setChanged, setOpen]
  );

  const add = useCallback(
    (step: E2eStep) => {
      const current = flowRef.current;
      if (!current) {
        return;
      }

      // The page is where this step left it: what was played of the test before is no longer all of it.
      const next = { ...current, steps: withStep(current.steps, step) };
      setOpen(next);
      setChanged(true);
      // Taken as it is done, before the page answers it.
      const taken = takePicture(documentOf(canvas), stepElementOf(step), toneOf(step));
      if (taken) {
        picture(next, next.steps.length - 1, taken);
      }

      forget(current.id);
      setOffered(undefined);
      spotlight(documentOf(canvas), stepElementOf(step), toneOf(step));
    },
    [forget, picture, setChanged, setOpen]
  );

  const accept = useCallback(
    (check: E2eExpectation) => {
      const kept = offered;
      add(check);
      setChecking(false);
      // What else the last step changed is still there to be added; an element picked is done with.
      if (kept?.from === 'change') {
        setOffered({ ...kept, checks: kept.checks.filter(each => each !== check) });
      }
    },
    [add, offered]
  );

  const offer = useCallback((next: OfferedChecks) => {
    const steps = flowRef.current?.steps ?? [];
    const since = steps.slice(steps.findLastIndex(step => !isExpectation(step)) + 1).map(step => JSON.stringify(step));
    setOffered({ ...next, checks: next.checks.filter(check => !since.includes(JSON.stringify(check))) });
  }, []);

  /** What goes after the test's last step, begun where that step leaves the page: its steps are played first. */
  const fromItsEnd = useCallback(
    (begin: () => void) => {
      if (atEnd.current) {
        begin();
      } else {
        play({ then: begin });
      }
    },
    [atEnd, play]
  );

  const record = useCallback(
    (on: boolean) => {
      rest();
      if (on) {
        fromItsEnd(() => setMode('recording'));
      }
    },
    [fromItsEnd, rest]
  );

  const check = useCallback(
    (on: boolean) => {
      setOffered(undefined);
      look(undefined);
      if (on) {
        fromItsEnd(() => setChecking(true));
      } else {
        setChecking(false);
      }
    },
    [fromItsEnd]
  );

  const point = useCallback((step: E2eStep | undefined) => {
    if (step) {
      spotlight(documentOf(canvas), stepElementOf(step), toneOf(step));
    } else {
      clearSpotlight(documentOf(canvas));
    }
  }, []);

  const save = useCallback(async (): Promise<string | undefined> => {
    const current = flowRef.current;
    if (!current) {
      return undefined;
    }

    const title =
      current.title.trim() ||
      titleFrom(
        current.steps,
        target => elementNameOf(flatRef.current, target),
        checkTitleOf(testsRef.current.unit ?? [])
      );
    const named = { ...current, title };
    const saved = withE2eTest(testsRef.current, named, savedId.current ?? current.id);
    const answer = await store(saved);
    if (!answer.ok) {
      return answer.problem;
    }

    setList(saved);
    // Changed again while it was being saved, it stays as it is now, still to be saved.
    if (flowRef.current === current) {
      setOpen(named);
      setChanged(false);
    }

    savedId.current = current.id;
    setLastFlow(current.id);

    return undefined;
  }, [setChanged, setLastFlow, setList, setOpen, store]);

  const discard = useCallback(() => {
    const kept = testsRef.current.e2e?.find(each => each.id === savedId.current);
    open(kept, kept?.id);
  }, [open]);

  const remove = useCallback(
    async (id: string): Promise<string | undefined> => {
      const left = withE2eTest(testsRef.current, undefined, id);
      const answer = await store(left);
      if (!answer.ok) {
        return answer.problem;
      }

      setList(left);
      if (savedId.current === id) {
        open(undefined, undefined);
      }

      return undefined;
    },
    [open, setList, store]
  );

  const pictures = useMemo(() => (flow ? picturesOf(allPictures, flow) : []), [allPictures, flow]);

  const value = useMemo<TestStudioValue>(
    () => ({
      active,
      settling,
      tests,
      flow,
      dirty,
      mode,
      suite,
      paused,
      checking,
      offered,
      plays,
      pictures,
      allPictures,
      looking,
      look,
      states,
      stepPlays,
      outcome,
      canvasKey,
      stepDelay,
      setStepDelay,
      enter,
      leave,
      load,
      select,
      close,
      start,
      adopt,
      edit,
      add,
      record,
      check,
      offer,
      accept,
      play,
      playAll,
      playListed,
      stopListed,
      report,
      forgetStates,
      pause,
      resume,
      next,
      stop,
      point,
      save,
      discard,
      remove,
      attach
    }),
    [
      active,
      settling,
      accept,
      add,
      adopt,
      allPictures,
      attach,
      canvasKey,
      check,
      checking,
      close,
      dirty,
      discard,
      edit,
      enter,
      flow,
      forgetStates,
      leave,
      load,
      looking,
      mode,
      next,
      offer,
      offered,
      outcome,
      pause,
      paused,
      pictures,
      play,
      playAll,
      playListed,
      stopListed,
      suite,
      plays,
      point,
      record,
      remove,
      report,
      resume,
      save,
      select,
      setStepDelay,
      start,
      states,
      stepPlays,
      stepDelay,
      stop,
      tests
    ]
  );

  return <TestStudioContext value={value}>{children}</TestStudioContext>;
};

export default TestStudioProvider;
