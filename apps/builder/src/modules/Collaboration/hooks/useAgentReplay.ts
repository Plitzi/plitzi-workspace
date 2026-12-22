import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { use, useCallback, useEffect, useRef } from 'react';

import { useBuilderStoreGetter } from '@plitzi/sdk-shared/store';
import { RTEvent } from '@plitzi/sdk-shared/websockets';
import AppContext from '@pmodules/App/AppContext';
import { useInSketch } from '@pmodules/App/helpers/activeView';
import { sharedZoom } from '@pmodules/Builder/helpers/canvasView';
import {
  CURSOR_LINGERS_MS,
  finishOnto,
  pageChangedBy,
  prefersReducedMotion,
  replayPaceOf,
  replayStepMs,
  replayStepsOf
} from '@pmodules/Collaboration/helpers/agentReplay';
import { FOLLOW_ACROSS_PAGES_KEY } from '@pmodules/Collaboration/helpers/collaboratorPlaces';
import BuilderSubscriptionsContext from '@pmodules/Network/contexts/BuilderSubscriptionsContext';

import type { Schema } from '@plitzi/sdk-shared';
import type { ReplayStep } from '@pmodules/Collaboration/helpers/agentReplay';

/** Whether an agent's changes are played on the canvas as they arrive, or applied at once: the person's to choose. */
export const AGENT_REPLAY_KEY = 'builder-state.agent.watchBuild';

/** How long each element of a change played takes to arrive (`ReplayPace`): the person's to choose too. */
export const AGENT_REPLAY_PACE_KEY = 'builder-state.agent.replayPace';

/** How long a page opened to follow the agent has to draw before its change plays on it. */
const PAGE_OPENS_MS = 400;

type Playing = {
  instanceId: string;
  after: Schema;
  steps: ReplayStep[];
  next: number;
  /** The document the canvas was last handed by this play: anything else in the store is someone else's edit. */
  shown: Schema['flat'];
  timer?: ReturnType<typeof setTimeout>;
};

/**
 * Plays the change of the agent the person follows on the canvas as it arrives: each element it added or changed on
 * the page open comes in order, its cursor going to each — the person sees the page being built rather than finding it
 * done. Anyone else's change lands at once: many at work never slow the canvas, and no play is drawn over another.
 * Every other change of the document — a person's, arriving or made here — is put on it once the play is ended
 * (`settle`): what it had yet to show lands whole, and the change on top. Followed (a
 * header avatar pressed), the canvas goes with its cursor (`CollaboratorArea`'s `follows`) and, when the person lets
 * it (`FOLLOW_ACROSS_PAGES_KEY`), to the page it changed when that is not the one open. Applied at once
 * when the person chose so (`AGENT_REPLAY_KEY`), asks the system for less motion, or nothing on the page open changed.
 * Someone else's edit meanwhile ends the play: what had yet to arrive is put on the document as it then is.
 */
const useAgentReplay = (apply: (schema: Schema) => void) => {
  const [watch] = useStorage<boolean>(AGENT_REPLAY_KEY, true);
  const [keptPace] = useStorage<unknown>(AGENT_REPLAY_PACE_KEY, 'auto');
  // Read as each moment is timed: a pace changed mid-play holds from the next element on.
  const pace = useRef(replayPaceOf(keptPace));
  pace.current = replayPaceOf(keptPace);
  const [acrossPages] = useStorage<boolean>(FOLLOW_ACROSS_PAGES_KEY, true);
  // In a sketch, the canvas's page is not changed under it to follow the agent.
  const inSketch = useInSketch();
  const { subscriptionsDeliver } = use(BuilderSubscriptionsContext);
  // The agent looks at the person's page at the person's zoom: following it moves the canvas, never zooms it.
  const zoom = sharedZoom(use(AppContext).zoom);
  const zoomNow = useRef(zoom);
  zoomNow.current = zoom;
  const getSchema = useBuilderStoreGetter('schema');
  const getPageId = useBuilderStoreGetter('navigation.currentPageId');
  const getFollowing = useBuilderStoreGetter('collaboration.following');
  const playing = useRef<Playing | undefined>(undefined);
  const leaving = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const point = useCallback(
    (instanceId: string, step: ReplayStep, pageId: string, first: boolean) => {
      // The cursor is drawn on the page's own canvas: an element of its layout is shown arriving, without it.
      if (step.focus.rootId !== pageId) {
        return;
      }

      const { id, rootId } = step.focus;
      clearTimeout(leaving.current);
      // After the canvas drew the element: the cursor is placed on it, and it has to be there.
      requestAnimationFrame(() => {
        if (first) {
          subscriptionsDeliver({ type: RTEvent.MOUSE, payload: { action: 'mouseEnter', rootId, instanceId } });
        }

        subscriptionsDeliver({
          type: RTEvent.MOUSE,
          payload: {
            action: 'mouseMove',
            rootId,
            instanceId,
            anchorId: id,
            x: 0.5,
            y: 0.5,
            dx: 0,
            dy: 0,
            zoom: zoomNow.current
          }
        });
        subscriptionsDeliver({ type: RTEvent.ELEMENT, payload: { action: 'selected', rootId, id, instanceId } });
      });
    },
    [subscriptionsDeliver]
  );

  const leave = useCallback(
    (instanceId: string, rootId: string) => {
      clearTimeout(leaving.current);
      leaving.current = setTimeout(
        () => subscriptionsDeliver({ type: RTEvent.MOUSE, payload: { action: 'mouseLeave', rootId, instanceId } }),
        CURSOR_LINGERS_MS
      );
    },
    [subscriptionsDeliver]
  );

  /** Ends the play under way, the document as it should be: the agent's, or — someone else edited — both. */
  const finish = useCallback(() => {
    const play = playing.current;
    if (!play) {
      return;
    }

    clearTimeout(play.timer);
    playing.current = undefined;
    const current = getSchema();
    const pending = play.steps.slice(play.next).map(step => step.focus.id);
    const edited = current.flat !== play.shown;
    apply(edited ? finishOnto(current, play.after, pending, play.shown) : play.after);
  }, [apply, getSchema]);

  /**
   * Ends the play under way where it is, drawing nothing more of it: a newer write of the whole document arrived, which
   * holds everything the play had yet to show — finished onto the older one first, the canvas would pass through a
   * document the platform no longer keeps.
   */
  const stop = useCallback(() => {
    clearTimeout(playing.current?.timer);
    playing.current = undefined;
  }, []);

  const advance = useCallback(() => {
    const play = playing.current;
    if (!play) {
      return;
    }

    // Someone else's edit since the last step — or while the page followed to was opening: finished onto it, never
    // played over it.
    if (getSchema().flat !== play.shown) {
      finish();

      return;
    }

    const step = play.steps[play.next];
    apply(step.schema);
    play.shown = step.schema.flat;
    play.next += 1;
    point(play.instanceId, step, getPageId(), play.next === 1);

    if (play.next >= play.steps.length) {
      playing.current = undefined;
      leave(play.instanceId, step.focus.rootId);

      return;
    }

    play.timer = setTimeout(advance, replayStepMs(play.steps.length, pace.current));
  }, [apply, finish, getPageId, getSchema, leave, point]);

  const play = useCallback(
    (instanceId: string, after: Schema) => {
      // A write arriving while another plays is the document whole, and newer: the play ends where it is, and this one
      // goes on from what the canvas shows — the rest of the one before shown with it.
      stop();
      // Played only for whom the person follows: everyone else's writes land at once, so many at work never slow the
      // canvas down, and no play is ever drawn over another's.
      if (!watch || prefersReducedMotion() || getFollowing() !== instanceId) {
        apply(after);

        return;
      }

      const before = getSchema();
      let pageId = getPageId();
      let steps = replayStepsOf(before, after, pageId);
      // Followed, and nothing of the page open changed: the canvas goes to the page the agent works on, to play it there.
      const elsewhere =
        steps.length === 0 && acrossPages && !inSketch && getFollowing() === instanceId
          ? pageChangedBy(before, after, pageId)
          : undefined;
      if (elsewhere !== undefined) {
        // Said as the agent's cursor going there, and the follow goes after it (`CollaboratorPlacesProvider`): opened
        // from here, the page was taken for one the person opened, which stops following.
        subscriptionsDeliver({
          type: RTEvent.MOUSE,
          payload: { action: 'mouseLeave', rootId: pageId, instanceId }
        });
        subscriptionsDeliver({ type: RTEvent.MOUSE, payload: { action: 'mouseEnter', rootId: elsewhere, instanceId } });
        pageId = elsewhere;
        steps = replayStepsOf(before, after, pageId);
      }

      if (steps.length === 0) {
        apply(after);

        return;
      }

      playing.current = { instanceId, after, steps, next: 0, shown: before.flat };
      if (elsewhere === undefined) {
        advance();
      } else {
        playing.current.timer = setTimeout(advance, PAGE_OPENS_MS);
      }
    },
    [acrossPages, advance, apply, getFollowing, getPageId, getSchema, inSketch, stop, subscriptionsDeliver, watch]
  );

  // Leaving the builder mid-play: nothing left to draw, and no timer left behind.
  useEffect(
    () => () => {
      clearTimeout(playing.current?.timer);
      clearTimeout(leaving.current);
      playing.current = undefined;
    },
    []
  );

  return { play, settle: finish };
};

export default useAgentReplay;
