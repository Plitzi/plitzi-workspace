import { useCallback, useRef, useState } from 'react';

import { documentOf, needsServer, playedOf, playOf, toneOf } from './flowPlay';
import { takePicture } from './pagePicture';
import { stepElementOf } from './sentences';
import { clearSpotlight, spotlight } from './spotlight';
import { pauseBefore } from './stepDelay';

import type { PlayHooks } from './flowPlay';
import type { PagePicture } from './pagePicture';
import type { SpacePrint } from './spaceFingerprint';
import type { FlowState, Outcome, PlayedTest, StepPlay, StudioMode } from './TestStudioContext';
import type { E2eResult } from '@plitzi/sdk-authoring';
import type { E2eTest, SpaceTests } from '@plitzi/sdk-shared';
import type { TSpaceE2eResult } from '@plitzi/sdk-shared/network';
import type { Dispatch, RefObject, SetStateAction } from 'react';

/** How a test went on the canvas, and the pages it went through: none known where it never opened one. */
export type CanvasResult = E2eResult & { pages?: readonly string[] };

export type PlaysOptions = {
  canvas: RefObject<HTMLIFrameElement | null>;
  /** One test played on a fresh canvas, as a new visitor. */
  playOnCanvas: (test: E2eTest, hooks: PlayHooks) => Promise<CanvasResult>;
  /** The test open, and the list as saved: read when a play starts. */
  flow: RefObject<E2eTest | undefined>;
  tests: RefObject<SpaceTests>;
  /** The pause between two steps, in milliseconds: read as each is reached. */
  delay: RefObject<number>;
  /** The space as it is now, told from the same one changed: what a play says is of it alone. */
  space: () => SpacePrint;
  setMode: Dispatch<SetStateAction<StudioMode>>;
  /** Keeps the page as it was at a step. */
  picture: (test: E2eTest, index: number, picture: PagePicture) => void;
};

export type PlayOptions = {
  stepping?: boolean;
  until?: number;
  /** Once it passed: what goes on from where the test leaves the page. */
  then?: () => void;
};

/**
 * The plays of the Tests area: the test open, step by step, held and stopped as asked; the list, one after another; and
 * what each last said, here or on the server — where it stands in the list, its steps when it is opened.
 */
const usePlays = ({ canvas, playOnCanvas, flow, tests, delay, space, setMode, picture }: PlaysOptions) => {
  const [suite, setSuite] = useState<'page' | 'list'>();
  const [paused, setPaused] = useState(false);
  const [plays, setPlays] = useState<(StepPlay | undefined)[]>([]);
  const [states, setStates] = useState<Partial<Record<string, FlowState>>>({});
  const [stepPlays, setStepPlays] = useState<Partial<Record<string, readonly (StepPlay | undefined)[]>>>({});
  const [outcome, setOutcome] = useState<Outcome>();
  const abort = useRef<AbortController | undefined>(undefined);
  const hold = useRef<{ paused: boolean; release?: () => void }>({ paused: false });
  // Those played in turn: the one playing, and what waits after it.
  const turn = useRef<{ now?: string; waiting: E2eTest[]; busy: boolean }>({ waiting: [], busy: false });
  const played = useRef(new Map<string, PlayedTest>());
  // Whether the page stands where the test open leaves it: what is recorded or checked now goes after its last step.
  const atEnd = useRef(false);

  const stateAt = useCallback(
    (id: string, state: FlowState) => setStates(current => ({ ...current, [id]: state })),
    []
  );
  const playAt = useCallback(
    (index: number, play: StepPlay) =>
      setPlays(current => {
        const next = [...current];
        next[index] = play;

        return next;
      }),
    []
  );
  const stepsAt = useCallback(
    (id: string, steps: readonly (StepPlay | undefined)[]) => setStepPlays(current => ({ ...current, [id]: steps })),
    []
  );
  const kept = useCallback(
    (id: string, { state, ...how }: PlayedTest, of: SpacePrint, pages?: readonly string[]) => {
      const playedOn = { space: of(pages), ...(pages ? { pages } : {}) };
      const on = state.state === 'passed' || state.state === 'failed' ? { ...state, ...playedOn } : state;
      played.current.set(id, { ...how, state: on });
      stateAt(id, on);
      stepsAt(id, how.plays);
    },
    [stateAt, stepsAt]
  );

  const stop = useCallback(() => {
    turn.current.waiting.forEach(({ id }) => stateAt(id, { state: 'stopped' }));
    turn.current.waiting = [];
    abort.current?.abort();
    hold.current.paused = false;
    hold.current.release?.();
    setPaused(false);
  }, [stateAt]);

  const stopListed = useCallback(
    (id: string) => {
      if (turn.current.now === id) {
        abort.current?.abort();
      } else {
        turn.current.waiting = turn.current.waiting.filter(each => each.id !== id);
        stateAt(id, { state: 'stopped' });
      }
    },
    [stateAt]
  );

  /** A test just opened, with what its last play said of it. */
  const show = useCallback((test: E2eTest | undefined) => {
    const last = test && played.current.get(test.id);
    setPlays(last?.plays ?? []);
    setOutcome(last?.outcome);
    atEnd.current = test?.steps.length === 0;
  }, []);

  /** What a play said of a test that is no longer the one it played. */
  const forget = useCallback(
    (id: string) => {
      played.current.delete(id);
      setStates(({ [id]: _gone, ...current }) => current);
      setStepPlays(({ [id]: _gone, ...current }) => current);
      if (flow.current?.id === id) {
        setPlays([]);
        setOutcome(undefined);
      }
    },
    [flow]
  );

  /** How a test went when it was last played, to be kept. */
  const playedAs = useCallback((id: string): PlayedTest | undefined => played.current.get(id), []);

  /** How a test went before the area was opened: unless it was played since, or is about to be. */
  const recall = useCallback(
    (id: string, how: PlayedTest) => {
      const { now, waiting } = turn.current;
      if (played.current.has(id) || now === id || waiting.some(each => each.id === id)) {
        return;
      }

      played.current.set(id, how);
      stateAt(id, how.state);
      stepsAt(id, how.plays);
    },
    [stateAt, stepsAt]
  );

  const forgetStates = useCallback(() => {
    played.current.clear();
    setStates({});
    setStepPlays({});
  }, []);

  const report = useCallback(
    (results: readonly TSpaceE2eResult[]) =>
      results.forEach(result => {
        kept(result.id, playedOf(result, 'server'), space());
        const test = tests.current.e2e?.find(each => each.id === result.id);
        result.steps.forEach(({ frame }, index) => {
          if (test && frame) {
            picture(test, index, { kind: 'image', src: frame });
          }
        });
      }),
    [kept, picture, space, tests]
  );

  /**
   * The page as a step meets it. One that presses something is seen before it does — what it presses may be gone after —
   * and any other once it is done, which is when it says something.
   */
  const see = useCallback(
    (test: E2eTest, index: number, when: 'before' | 'after' | 'failed') => {
      const step = test.steps[index];
      const presses = ['click', 'hover', 'drag'].includes(step.kind);
      if (when !== 'failed' && presses !== (when === 'before')) {
        return;
      }

      const taken = takePicture(documentOf(canvas), stepElementOf(step), when === 'failed' ? 'failed' : toneOf(step));
      if (taken) {
        picture(test, index, taken);
      }
    },
    [canvas, picture]
  );

  const play = useCallback(
    ({ stepping = false, until, then }: PlayOptions = {}) => {
      const test = flow.current;
      if (!test) {
        return;
      }

      const server = needsServer(test);
      if (server) {
        setOutcome({ ok: false, said: `This test needs its own browser (${server}). Run it on the server.` });
        stateAt(test.id, { state: 'server', why: server });

        return;
      }

      const controller = new AbortController();
      abort.current = controller;
      hold.current = { paused: stepping };
      atEnd.current = false;
      setPaused(stepping);
      setMode('playing');
      setOutcome(undefined);
      setPlays(test.steps.map(() => undefined));
      stateAt(test.id, { state: 'playing', played: 0 });

      const run = async (): Promise<boolean> => {
        const of = space();
        const result = await playOnCanvas(test, {
          signal: controller.signal,
          beforeStep: async (step, index) => {
            spotlight(documentOf(canvas), stepElementOf(step), toneOf(step));
            // Played up to the step pressed: held before the one after it, the page as it stands there.
            if (until !== undefined && index === until + 1) {
              hold.current.paused = true;
              setPaused(true);
            }

            if (hold.current.paused) {
              playAt(index, { state: 'next' });
              await new Promise<void>(resolve => {
                hold.current.release = resolve;
              });
              hold.current.release = undefined;
            }

            if (controller.signal.aborted) {
              return;
            }

            playAt(index, { state: 'running' });
            await pauseBefore(delay, index, controller.signal);
            see(test, index, 'before');
          },
          onStep: (_page, step, index) => {
            playAt(index, playOf(step));
            see(test, index, step.ok ? 'after' : 'failed');
            stateAt(test.id, { state: 'playing', played: index + 1 });
            if (!step.ok) {
              spotlight(documentOf(canvas), stepElementOf(test.steps[index]), 'failed');
            }

            return Promise.resolve(undefined);
          }
        });
        const how = playedOf(result);
        kept(test.id, how, of, result.pages);
        setPlays(how.plays);
        setOutcome(how.outcome);
        if (result.ok) {
          clearSpotlight(documentOf(canvas));
        }

        return result.ok;
      };

      void run()
        .catch((error: unknown) => {
          const said = error instanceof Error ? error.message : String(error);
          setOutcome({ ok: false, said });
          stateAt(test.id, { state: 'failed', read: said });

          return false;
        })
        .then(ok => {
          // Another play has begun since: how things stand is its own to say.
          if (abort.current !== controller) {
            return;
          }

          abort.current = undefined;
          hold.current = { paused: false };
          atEnd.current = ok;
          setPaused(false);
          setMode('idle');
          if (ok) {
            then?.();
          }
        });
    },
    [canvas, delay, flow, kept, playAt, playOnCanvas, see, setMode, space, stateAt]
  );

  /** One test of those played in turn, each of its steps said as it goes. */
  const playNext = useCallback(
    async (test: E2eTest, paces: boolean) => {
      const controller = new AbortController();
      abort.current = controller;
      turn.current.now = test.id;
      stateAt(test.id, { state: 'playing', played: 0 });
      const of = space();
      const reached: StepPlay[] = [];
      const result = await playOnCanvas(test, {
        signal: controller.signal,
        beforeStep: async (step, index) => {
          spotlight(documentOf(canvas), stepElementOf(step), toneOf(step));
          stepsAt(test.id, [...reached, { state: 'running' }]);
          if (paces) {
            await pauseBefore(delay, index, controller.signal);
          }

          see(test, index, 'before');
        },
        onStep: (_page, step, index) => {
          see(test, index, step.ok ? 'after' : 'failed');
          reached.push(playOf(step));
          stepsAt(test.id, [...reached]);
          stateAt(test.id, { state: 'playing', played: index + 1 });

          return Promise.resolve(undefined);
        }
      }).catch((error: unknown): CanvasResult => ({
        id: test.id,
        title: test.title,
        ok: false,
        ms: 0,
        steps: [],
        problem: error instanceof Error ? error.message : String(error)
      }));
      kept(test.id, playedOf(result), of, result.pages);
      turn.current.now = undefined;

      return controller;
    },
    [canvas, delay, kept, playOnCanvas, see, space, stateAt, stepsAt]
  );

  /** `list` played in turn, after what is already waiting: beside the `page`, or followed in the `list` they are in. */
  const playInTurn = useCallback(
    (list: readonly E2eTest[], where: 'page' | 'list') => {
      list.forEach(each => {
        const server = needsServer(each);
        played.current.delete(each.id);
        stepsAt(each.id, []);
        stateAt(each.id, server ? { state: 'server', why: server } : { state: 'queued' });
        if (!server) {
          turn.current.waiting.push(each);
        }
      });
      if (turn.current.busy || turn.current.waiting.length === 0) {
        return;
      }

      turn.current.busy = true;
      hold.current = { paused: false };
      setSuite(where);

      const run = async () => {
        let last: AbortController | undefined;
        for (let test = turn.current.waiting.shift(); test; test = turn.current.waiting.shift()) {
          setMode('playing');
          last = await playNext(test, where === 'page');
        }

        clearSpotlight(documentOf(canvas));
        turn.current.busy = false;
        setSuite(undefined);
        // Unless a test was opened meanwhile, and is played or recorded: how things stand is its own to say.
        if (abort.current === last) {
          abort.current = undefined;
          setMode(mode => (mode === 'playing' ? 'idle' : mode));
        }
      };

      void run();
    },
    [canvas, playNext, setMode, stateAt, stepsAt]
  );

  const playAll = useCallback(
    (only?: readonly string[]) =>
      playInTurn(
        (tests.current.e2e ?? []).filter(each => !only || only.includes(each.id)),
        'page'
      ),
    [playInTurn, tests]
  );

  const playListed = useCallback(
    (id: string) => {
      const taken = turn.current.now === id || turn.current.waiting.some(each => each.id === id);
      playInTurn(taken ? [] : (tests.current.e2e ?? []).filter(each => each.id === id), 'list');
    },
    [playInTurn, tests]
  );

  const pause = useCallback(() => {
    hold.current.paused = true;
    setPaused(true);
  }, []);

  const resume = useCallback(() => {
    hold.current.paused = false;
    setPaused(false);
    hold.current.release?.();
  }, []);

  const next = useCallback(() => hold.current.release?.(), []);

  return {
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
    playedAs,
    recall,
    report,
    play,
    playAll,
    playListed,
    stopListed,
    pause,
    resume,
    next,
    stop
  };
};

export default usePlays;
