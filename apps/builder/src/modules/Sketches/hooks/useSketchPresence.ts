import { use, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { throttle } from '@plitzi/sdk-shared/helpers';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { RTEvent } from '@plitzi/sdk-shared/websockets';
import { collaboratorTitle } from '@pmodules/Collaboration/CollaborationHelper';
import BuilderSubscriptionsContext from '@pmodules/Network/contexts/BuilderSubscriptionsContext';

import { MOMENT_LIFE, liveMoments, readMoment } from '../helpers/moments';

import type { SketchMoment, SketchMomentKind } from '../helpers/moments';
import type { SubscriptionCollaborator } from '@plitzi/sdk-shared';
import type { SketchBox } from '@plitzi/sdk-shared/sketch';
import type { RTPayload } from '@plitzi/sdk-shared/websockets';

/** Someone else in the sketch, as this builder last heard them: never kept, gone when they go quiet. */
export type SketchView = {
  x: number;
  y: number;
  zoom: number;
  width?: number;
  height?: number;
  pageId?: string;
  nodeIds: string[];
  /** What else they have selected: several pages, notes, references. */
  pageIds?: string[];
  noteIds?: string[];
  referenceIds?: string[];
};

export type SketchPeer = {
  instanceId: string;
  name: string;
  color: string;
  pointer?: { x: number; y: number };
  /** Where they look: the middle of their view on the sketch, its size there, their zoom. */
  view?: SketchView;
  moving?: { pageId: string; boxes: Record<string, SketchBox> };
  heardAt: number;
};

/** How often a pointer and a drag are sent, and a view. */
const POINTER_MS = 50;
const VIEW_MS = 250;

/** How long someone silent is still shown: a tab put away stops sending, and its pointer should not linger. */
const QUIET_MS = 15_000;

/** A moment as it is drawn: whose, in their colour. */
export type ShownMoment = SketchMoment & { color?: string; name?: string };

export type UseSketchPresence = {
  peers: SketchPeer[];
  /** The laser, words and reactions alive now — this person's own among them. */
  moments: ShownMoment[];
  /** A moment of this person's, shown here and sent to the others. */
  moment: (kind: SketchMomentKind, x: number, y: number, text?: string) => void;
  pointer: (x: number, y: number) => void;
  leave: () => void;
  view: (view: SketchView) => void;
  moving: (pageId: string, boxes: Record<string, SketchBox>) => void;
};

/**
 * Who else is in this sketch and what they do — their pointers in the sketch's own coordinates (exact on every screen at
 * any zoom), what they look at and have selected, what they are moving while they move it — on the builder's own
 * connection: no socket of its own, nothing kept.
 */
const useSketchPresence = (sketchId: string): UseSketchPresence => {
  const { supportRealTime, subscriptionsPush, subscriptionsRegisterCallback, subscriptionsUnregisterCallback } =
    use(BuilderSubscriptionsContext);
  const [collaborators] = useBuilderStore('collaboration.collaborators');
  const [heard, setHeard] = useState<Record<string, Omit<SketchPeer, 'name' | 'color'>>>({});
  const [moments, setMoments] = useState<SketchMoment[]>([]);
  const live = useRef(supportRealTime);
  live.current = supportRealTime;

  useEffect(() => {
    const subscriber = `sketch:${sketchId}`;
    subscriptionsRegisterCallback(
      RTEvent.SKETCH,
      (payload: RTPayload<RTEvent.SKETCH>) => {
        if (payload.sketchId !== sketchId) {
          return;
        }

        const said = readMoment(payload);
        if (said) {
          setMoments(previous => [
            ...previous,
            { ...said, id: crypto.randomUUID(), instanceId: payload.instanceId, at: Date.now() }
          ]);
        }

        setHeard(previous => {
          const before = previous[payload.instanceId] ?? { instanceId: payload.instanceId, heardAt: 0 };
          const now = { ...before, heardAt: Date.now() };
          switch (payload.action) {
            case 'pointer':
              return { ...previous, [payload.instanceId]: { ...now, pointer: { x: payload.x, y: payload.y } } };
            case 'leave': {
              const { [payload.instanceId]: _gone, ...rest } = previous;

              return rest;
            }
            case 'view': {
              const { x, y, zoom, width, height, pageId, nodeIds, pageIds, noteIds, referenceIds } = payload;

              return {
                ...previous,
                [payload.instanceId]: {
                  ...now,
                  view: { x, y, zoom, width, height, pageId, nodeIds, pageIds, noteIds, referenceIds }
                }
              };
            }
            case 'moving': {
              const moving =
                Object.keys(payload.boxes).length > 0 ? { pageId: payload.pageId, boxes: payload.boxes } : undefined;

              return { ...previous, [payload.instanceId]: { ...now, moving } };
            }
            case 'laser':
              return { ...previous, [payload.instanceId]: { ...now, pointer: { x: payload.x, y: payload.y } } };
            case 'say':
            case 'react':
              return { ...previous, [payload.instanceId]: now };
          }
        });
      },
      subscriber
    );

    return () => subscriptionsUnregisterCallback(RTEvent.SKETCH, subscriber);
  }, [sketchId, subscriptionsRegisterCallback, subscriptionsUnregisterCallback]);

  // A moment goes when its life is over: checked while any is alive, never otherwise.
  useEffect(() => {
    if (moments.length === 0) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      setMoments(previous => {
        const alive = liveMoments(previous, Date.now());

        return alive.length === previous.length ? previous : alive;
      });
    }, MOMENT_LIFE.laser / 3);

    return () => window.clearInterval(timer);
  }, [moments.length]);

  // The quiet ones are let go of.
  useEffect(() => {
    const timer = window.setInterval(() => {
      setHeard(previous => {
        const kept = Object.entries(previous).filter(([, peer]) => Date.now() - peer.heardAt < QUIET_MS);

        return kept.length === Object.keys(previous).length ? previous : Object.fromEntries(kept);
      });
    }, QUIET_MS / 3);

    return () => window.clearInterval(timer);
  }, []);

  const send = useCallback(
    (payload: Parameters<typeof subscriptionsPush>[0]) => {
      if (live.current) {
        subscriptionsPush(payload);
      }
    },
    [subscriptionsPush]
  );

  const pointer = useMemo(
    () =>
      throttle(
        (x: number, y: number) => send({ type: RTEvent.SKETCH, payload: { action: 'pointer', sketchId, x, y } }),
        POINTER_MS
      ),
    [send, sketchId]
  );

  const view = useMemo(
    () =>
      throttle(
        (seen: SketchView) => send({ type: RTEvent.SKETCH, payload: { action: 'view', sketchId, ...seen } }),
        VIEW_MS
      ),
    [send, sketchId]
  );

  const moving = useMemo(
    () =>
      throttle(
        (pageId: string, boxes: Record<string, SketchBox>) =>
          send({ type: RTEvent.SKETCH, payload: { action: 'moving', sketchId, pageId, boxes } }),
        POINTER_MS
      ),
    [send, sketchId]
  );

  const sendLaser = useMemo(
    () =>
      throttle(
        (x: number, y: number) => send({ type: RTEvent.SKETCH, payload: { action: 'laser', sketchId, x, y } }),
        POINTER_MS / 2
      ),
    [send, sketchId]
  );

  const moment = useCallback(
    (kind: SketchMomentKind, x: number, y: number, text?: string) => {
      const at = { x: Math.round(x), y: Math.round(y) };
      setMoments(previous => [
        ...previous,
        { id: crypto.randomUUID(), instanceId: 'me', kind, ...at, text, at: Date.now() }
      ]);
      if (kind === 'laser') {
        sendLaser(at.x, at.y);
      } else if (kind === 'say' && text) {
        send({ type: RTEvent.SKETCH, payload: { action: 'say', sketchId, ...at, text } });
      } else if (kind === 'react' && text) {
        send({ type: RTEvent.SKETCH, payload: { action: 'react', sketchId, ...at, emoji: text } });
      }
    },
    [send, sendLaser, sketchId]
  );

  const leave = useCallback(
    () => send({ type: RTEvent.SKETCH, payload: { action: 'leave', sketchId } }),
    [send, sketchId]
  );

  useEffect(() => () => leave(), [leave]);

  const peers = useMemo(() => {
    const byInstance = new Map<string, SubscriptionCollaborator>(
      collaborators.map(collaborator => [collaborator.instanceId, collaborator])
    );

    return Object.values(heard).flatMap(peer => {
      const collaborator = byInstance.get(peer.instanceId);

      return collaborator ? [{ ...peer, name: collaboratorTitle(collaborator), color: collaborator.color }] : [];
    });
  }, [collaborators, heard]);

  const shown = useMemo(() => {
    const byInstance = new Map(peers.map(peer => [peer.instanceId, peer]));

    return moments.map(each => {
      const peer = byInstance.get(each.instanceId);

      return peer ? { ...each, color: peer.color, name: peer.name } : each;
    });
  }, [moments, peers]);

  return useMemo(
    () => ({ peers, moments: shown, moment, pointer, leave, view, moving }),
    [leave, moment, moving, peers, pointer, shown, view]
  );
};

export default useSketchPresence;
