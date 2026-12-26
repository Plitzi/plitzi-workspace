import { useCallback, useRef, useState } from 'react';

import { documentOf, needsServer, playedOf, playOf, toneOf } from './flowPlay';
import { takePicture } from './pagePicture';
import { stepElementOf } from './sentences';
import { clearSpotlight, spotlight } from './spotlight';
import { pauseBefore } from './stepDelay';

import type { PlayHooks } from './flowPlay';
import type { PagePicture } from './pagePicture';
import type { FlowState, Outcome, PlayedTest, StepPlay, StudioMode } from './TestStudioContext';
import type { E2eResult } from '@plitzi/sdk-authoring';
import type { E2eTest, SpaceTests } from '@plitzi/sdk-shared';
import type { TSpaceE2eResult } from '@plitzi/sdk-shared/network';
import type { RefObject } from 'react';

export type PlaysOptions = {
  canvas: RefObject<HTMLIFrameElement | null>;
  /** One test played on a fresh canvas, as a new visitor. */
  playOnCanvas: (test: E2eTest, hooks: PlayHooks) => Promise<E2eResult>;
  /** The test open, and the list as saved: read when a play starts. */
  flow: RefObject<E2eTest | undefined>;
  tests: RefObject<SpaceTests>;
  /** The pause between two steps, in seconds: read as each is reached. */
  delay: RefObject<number>;
  setMode: (mode: StudioMode) => void;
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
const usePlays = ({ canvas, playOnCanvas, flow, tests, delay, setMode, picture }: PlaysOptions) => {
  const [playingAll, setPlayingAll] = useState(false);
  const [paused, setPaused] = useState(false);
  const [plays, setPlays] = useState<(StepPlay | undefined)[]>([]);
  const [states, setStates] = useState<Partial<Record<string, FlowState>>>({});
  const [stepPlays, setStepPlays] = useState<Partial<Record<string, readonly (StepPlay | undefined)[]>>>({});
  const [outcome, setOutcome] = useState<Outcome>();
  const abort = useRef<AbortController | undefined>(undefined);
  const hold = useRef<{ paused: boolean; release?: () => void }>({ paused: false });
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
    (id: string, how: PlayedTest) => {
      played.current.set(id, how);
      stateAt(id, how.state);
      stepsAt(id, how.plays);
    },
    [stateAt, stepsAt]
  );

  const stop = useCallback(() => {
    abort.current?.abort();
    hold.current.paused = false;
    hold.current.release?.();
    setPaused(false);
  }, []);

  /** A test just opened, with what its last play said of it. */
  const show = useCallback((test: E2eTest | undefined) => {
    const last = test && played.current.get(test.id);
    setPlays(last?.plays ?? []);
    setOutcome(last?.outcome);
    atEnd.current = test?.steps.length === 0;
  }, []);

  /** What a play said of a test that is no longer the one it played. */
  const forget = useCallback((id: string) => {
    played.current.delete(id);
    setStates(({ [id]: _gone, ...current }) => current);
    setStepPlays(({ [id]: _gone, ...current }) => current);
    setPlays([]);
    setOutcome(undefined);
  }, []);

  const forgetStates = useCallback(() => {
    played.current.clear();
    setStates({});
    setStepPlays({});
  }, []);

  const report = useCallback(
    (results: readonly TSpaceE2eResult[]) =>
      results.forEach(result => {
        kept(result.id, playedOf(result, 'server'));
        const test = tests.current.e2e?.find(each => each.id === result.id);
        result.steps.forEach(({ frame }, index) => {
          if (test && frame) {
            picture(test, index, { kind: 'image', src: frame });
          }
        });
      }),
    [kept, picture, tests]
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
            await pauseBefore(delay, index);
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
        kept(test.id, how);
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
    [canvas, delay, flow, kept, playAt, playOnCanvas, see, setMode, stateAt]
  );

  const playAll = useCallback(
    (only?: readonly string[]) => {
      const list = (tests.current.e2e ?? []).filter(each => !only || only.includes(each.id));
      const controller = new AbortController();
      abort.current = controller;
      hold.current = { paused: false };
      setMode('playing');
      setPlayingAll(true);
      list.forEach(each => {
        const server = needsServer(each);
        played.current.delete(each.id);
        stepsAt(each.id, []);
        stateAt(each.id, server ? { state: 'server', why: server } : { state: 'queued' });
      });

      const run = async () => {
        for (const each of list) {
          if (needsServer(each)) {
            continue;
          }

          if (controller.signal.aborted) {
            stateAt(each.id, { state: 'stopped' });
            continue;
          }

          stateAt(each.id, { state: 'playing', played: 0 });
          const reached: StepPlay[] = [];
          const result = await playOnCanvas(each, {
            signal: controller.signal,
            // No pause between steps: it is there to watch one test work, and playing them all asks for the outcome.
            beforeStep: (step, index) => {
              spotlight(documentOf(canvas), stepElementOf(step), toneOf(step));
              see(each, index, 'before');
              stepsAt(each.id, [...reached, { state: 'running' }]);

              return Promise.resolve();
            },
            onStep: (_page, step, index) => {
              see(each, index, step.ok ? 'after' : 'failed');
              reached.push(playOf(step));
              stepsAt(each.id, [...reached]);
              stateAt(each.id, { state: 'playing', played: index + 1 });

              return Promise.resolve(undefined);
            }
          }).catch((error: unknown): E2eResult => ({
            id: each.id,
            title: each.title,
            ok: false,
            ms: 0,
            steps: [],
            problem: error instanceof Error ? error.message : String(error)
          }));
          kept(each.id, playedOf(result));
        }

        clearSpotlight(documentOf(canvas));
      };

      void run().finally(() => {
        abort.current = undefined;
        setPlayingAll(false);
        setMode('idle');
      });
    },
    [canvas, kept, playOnCanvas, see, setMode, stateAt, stepsAt, tests]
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
    playingAll,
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
    play,
    playAll,
    pause,
    resume,
    next,
    stop
  };
};

export default usePlays;
