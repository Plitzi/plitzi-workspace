import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { use, useCallback, useEffect, useRef, useState } from 'react';

import { placeNodes } from '@plitzi/sdk-shared/sketch';
import { useBuilderStoreGetter } from '@plitzi/sdk-shared/store';
import { RTEvent } from '@plitzi/sdk-shared/websockets';
import {
  CURSOR_LINGERS_MS,
  prefersReducedMotion,
  replayPaceOf,
  replayStepMs
} from '@pmodules/Collaboration/helpers/agentReplay';
import { AGENT_REPLAY_KEY, AGENT_REPLAY_PACE_KEY } from '@pmodules/Collaboration/hooks/useAgentReplay';
import BuilderSubscriptionsContext from '@pmodules/Network/contexts/BuilderSubscriptionsContext';

import { sketchReplayStepsOf } from '../helpers/agentReplay';

import type { SketchRemoteChange } from './useSketchDocument';
import type { SketchPageChange, SketchReplayStep } from '../helpers/agentReplay';
import type { SketchPage } from '@plitzi/sdk-shared/sketch';

export type SketchAgentReplayOptions = {
  sketchId: string;
  /** The sketch's pages as they are kept: what a play is checked against, and ends on. */
  pages: Record<string, SketchPage>;
  pageOrder: readonly string[];
  /** The person's zoom: the agent's view is told at it, so following the agent moves the view and never zooms it. */
  zoom: number;
};

export type SketchAgentReplay = {
  /** An agent's write, played as it arrives. */
  play: (change: SketchRemoteChange) => void;
  /** The pages the play shows instead of what is kept, while it plays. */
  shown: Record<string, SketchPage> | undefined;
};

type Playing = { by: string; changes: readonly SketchPageChange[]; steps: SketchReplayStep[]; next: number };

/**
 * Plays the write of the agent the person follows on the sketch as the builder's canvas plays one on a page
 * (`useAgentReplay`) — anyone else's shown whole at once: each layer and
 * object it added or changed arrives in order, at the person's pace (`AGENT_REPLAY_PACE_KEY`), the agent's cursor going
 * to each and selecting it — told to this builder's sketch presence as the agent's, so it is drawn, named and followed
 * as any collaborator is (followed, the view goes with it, to whichever page it works on). Applied at once when the
 * person chose so (`AGENT_REPLAY_KEY`) or asks the system for less motion. The play only shows: what is kept is the
 * whole write from the start, so an edit meanwhile — the person's or another's — ends it, everything shown at once.
 */
const useSketchAgentReplay = ({ sketchId, pages, pageOrder, zoom }: SketchAgentReplayOptions): SketchAgentReplay => {
  const [watch] = useStorage<boolean>(AGENT_REPLAY_KEY, true);
  const [keptPace] = useStorage<unknown>(AGENT_REPLAY_PACE_KEY, 'auto');
  // Read as each moment is timed: a pace changed mid-play holds from the next layer or object on.
  const pace = useRef(replayPaceOf(keptPace));
  pace.current = replayPaceOf(keptPace);
  const { subscriptionsDeliver } = use(BuilderSubscriptionsContext);
  const getFollowing = useBuilderStoreGetter('collaboration.following');
  const [shown, setShown] = useState<Record<string, SketchPage>>();
  const playing = useRef<Playing | undefined>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const leaving = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const kept = useRef(pages);
  kept.current = pages;
  const order = useRef(pageOrder);
  order.current = pageOrder;
  const viewZoom = useRef(zoom);
  viewZoom.current = zoom;

  const point = useCallback(
    (by: string, step: SketchReplayStep) => {
      const page = Object.hasOwn(step.pages, step.focus.pageId) ? step.pages[step.focus.pageId] : undefined;
      const placed = page ? placeNodes(page) : undefined;
      const box = placed && Object.hasOwn(placed, step.focus.nodeId) ? placed[step.focus.nodeId] : undefined;
      if (!page || !box) {
        return;
      }

      clearTimeout(leaving.current);
      const x = page.x + box.x + box.width / 2;
      const y = page.y + box.y + box.height / 2;
      subscriptionsDeliver({ type: RTEvent.SKETCH, payload: { action: 'pointer', sketchId, x, y, instanceId: by } });
      subscriptionsDeliver({
        type: RTEvent.SKETCH,
        payload: {
          action: 'view',
          sketchId,
          x,
          y,
          zoom: viewZoom.current,
          pageId: page.id,
          nodeIds: [step.focus.nodeId],
          instanceId: by
        }
      });
    },
    [sketchId, subscriptionsDeliver]
  );

  const leave = useCallback(
    (by: string) => {
      clearTimeout(leaving.current);
      leaving.current = setTimeout(
        () => subscriptionsDeliver({ type: RTEvent.SKETCH, payload: { action: 'leave', sketchId, instanceId: by } }),
        CURSOR_LINGERS_MS
      );
    },
    [sketchId, subscriptionsDeliver]
  );

  /** Ends the play under way: what is kept shown whole. */
  const finish = useCallback(() => {
    const play = playing.current;
    if (!play) {
      return;
    }

    clearTimeout(timer.current);
    playing.current = undefined;
    setShown(undefined);
    leave(play.by);
  }, [leave]);

  const advance = useCallback(() => {
    const play = playing.current;
    if (!play) {
      return;
    }

    // An edit since the play began — a page neither as it was nor as the agent left it: everything shown at once.
    const edited = play.changes.some(({ before, after }) => {
      const now = Object.hasOwn(kept.current, after.id) ? kept.current[after.id] : undefined;

      return now !== after && now !== before;
    });
    if (edited) {
      finish();

      return;
    }

    const step = play.steps[play.next];
    play.next += 1;
    point(play.by, step);
    if (play.next >= play.steps.length) {
      playing.current = undefined;
      setShown(undefined);
      leave(play.by);

      return;
    }

    setShown(step.pages);
    timer.current = setTimeout(advance, replayStepMs(play.steps.length, pace.current));
  }, [finish, leave, point]);

  const play = useCallback(
    ({ by, changes }: SketchRemoteChange) => {
      // A write arriving while another plays: that one is shown whole, and this one starts from there.
      finish();
      // Played only for whom the person follows: everyone else's writes are shown whole at once.
      if (!watch || prefersReducedMotion() || getFollowing() !== by) {
        return;
      }

      const steps = sketchReplayStepsOf(changes, order.current);
      if (steps.length === 0) {
        return;
      }

      playing.current = { by, changes, steps, next: 0 };
      advance();
    },
    [advance, finish, getFollowing, watch]
  );

  // Leaving the sketch mid-play: nothing left to draw, and no timer left behind.
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      clearTimeout(leaving.current);
      playing.current = undefined;
    },
    []
  );

  return { play, shown };
};

export default useSketchAgentReplay;
