import { memo, use, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { omit, throttle } from '@plitzi/sdk-shared/helpers';
import { useBuilderStoreSetter } from '@plitzi/sdk-shared/store';
import { RTEvent } from '@plitzi/sdk-shared/websockets';
import BuilderOverlay from '@pmodules/Builder/components/BuilderOverlay';
import { reveal } from '@pmodules/Builder/helpers/reveal';
import {
  cursorAnchorOf,
  resolveCursorPosition,
  resolveElementState
} from '@pmodules/Collaboration/CollaborationHelper';
import CollaboratorPlacesContext from '@pmodules/Collaboration/contexts/CollaboratorPlacesContext';
import { COLLABORATOR_ASK_MS } from '@pmodules/Collaboration/helpers/collaboratorPlaces';
import BuilderSubscriptionsContext from '@pmodules/Network/contexts/BuilderSubscriptionsContext';

import CollaboratorCursor from './CollaboratorCursor';

import type {
  DisplayMode,
  SubscriptionCollaboratorElementState,
  SubscriptionCollaboratorPointer
} from '@plitzi/sdk-shared';
import type { RTMessageManagedServer } from '@plitzi/sdk-shared/websockets';
import type { RefObject } from 'react';

export type CollaboratorAreaProps = {
  baseElementId?: string;
  color?: string;
  debugMode?: boolean;
  elementState?: SubscriptionCollaboratorElementState;
  /**
   * The canvas brings what the cursor goes to into view: the collaborator the person follows (a header avatar
   * pressed). Anyone else's cursor never moves the canvas — it would scroll the page under the person's own hands.
   */
  follows?: boolean;
  instanceId: string;
  title?: string;
  refIframe: RefObject<HTMLIFrameElement | null>;
  trackingContainerRef: RefObject<HTMLDivElement | null>;
  displayMode?: DisplayMode;
};

// The cursor is drawn from the socket straight to the DOM; this only mirrors it into the store for the devtools,
// slowly and only under debug mode, so inspecting a session never puts the pointer on the render path.
const POINTER_MIRROR_INTERVAL = 200;

/** One collaborator's presence on this canvas: their cursor and the overlays of what they have hovered/selected. */
const CollaboratorArea = ({
  baseElementId = '',
  color = '#000',
  debugMode = false,
  elementState,
  follows = false,
  instanceId,
  title = '',
  refIframe,
  trackingContainerRef,
  displayMode = 'desktop'
}: CollaboratorAreaProps) => {
  const [elementSelected, setElementSelected] = useState<string | undefined>(undefined);
  const [elementHovered, setElementHovered] = useState<string | undefined>(undefined);
  const refCursor = useRef<HTMLDivElement>(null);
  const refPositioned = useRef(false);
  const refLastMove = useRef<Extract<RTMessageManagedServer, { type: RTEvent.MOUSE }>['payload']>(undefined);
  const { supportRealTime, subscriptionsRegisterCallback, subscriptionsUnregisterCallback } =
    use(BuilderSubscriptionsContext);
  const { asked, placeOf, shown } = use(CollaboratorPlacesContext);
  const setState = useBuilderStoreSetter();

  const mirrorPointer = useMemo(
    () =>
      throttle(
        (pointer: SubscriptionCollaboratorPointer) =>
          setState('collaboration.pointers', state => ({ ...state, [instanceId]: pointer })),
        POINTER_MIRROR_INTERVAL
      ),
    [instanceId, setState]
  );

  const clearPointer = useCallback(() => {
    // Same trailing-edge trap as the wire: a mirror still owed would resurrect the entry after it is gone.
    mirrorPointer.cancel();
    setState('collaboration.pointers', state => omit(state ?? {}, [instanceId]));
  }, [instanceId, mirrorPointer, setState]);

  const realtimeCallbackMouse = useCallback(
    (payload: Extract<RTMessageManagedServer, { type: RTEvent.MOUSE }>['payload']) => {
      // Every collaborator area listens to the same event, so each one keeps only its own collaborator's moves.
      if (payload.instanceId !== instanceId || !refCursor.current) {
        return;
      }

      // The cursor only belongs on the canvas the collaborator is actually pointing at: anything arriving from
      // another root (they moved to another page/layout) hides it here instead of leaving it stuck.
      if (baseElementId !== payload.rootId || payload.action === 'mouseLeave') {
        refCursor.current.style.display = 'none';
        refPositioned.current = false;
        refLastMove.current = undefined;
        if (debugMode) {
          clearPointer();
        }

        return;
      }

      switch (payload.action) {
        case 'mouseEnter': {
          // Shown on its first resolved position instead of here: revealing it now would park it on the corner
          // until a move arrives, and then glide it across the canvas.
          refPositioned.current = false;

          break;
        }

        case 'mouseMove': {
          const { x, y, dx, dy, anchorId, zoom: collaboratorZoom } = payload;
          refLastMove.current = payload;
          const anchorDOM = follows
            ? cursorAnchorOf(anchorId, { rootId: baseElementId, containerDOM: trackingContainerRef.current })
            : undefined;
          // Scrolled within the canvas alone, and only when out of view; the cursor is placed in the page's own
          // coordinates, so it lands on the element wherever the scroll is meanwhile.
          if (anchorDOM) {
            reveal(anchorDOM);
          }

          const position = resolveCursorPosition(
            { x, y, dx, dy, anchorId },
            {
              rootId: baseElementId,
              containerDOM: trackingContainerRef.current,
              iframeDOM: refIframe.current
            }
          );

          if (!position) {
            break;
          }

          // The first position lands without the CSS transition, so the cursor appears where it belongs instead
          // of sliding in from the canvas origin.
          refCursor.current.style.transition = refPositioned.current ? '' : 'none';
          refCursor.current.style.translate = `${position.x}px ${position.y}px`;
          if (!refPositioned.current) {
            refPositioned.current = true;
            refCursor.current.style.display = 'flex';
          }

          const usernameDOM = refCursor.current.querySelector('.cursor-username');
          if (usernameDOM) {
            usernameDOM.textContent = `${title}${collaboratorZoom !== 1 ? ` (${Math.round(collaboratorZoom * 100)}%)` : ''}`;
          }

          if (debugMode) {
            mirrorPointer({ rootId: baseElementId, anchorId, x: position.x, y: position.y });
          }

          break;
        }

        default:
      }
    },
    [baseElementId, clearPointer, debugMode, follows, instanceId, mirrorPointer, refIframe, title, trackingContainerRef]
  );

  const realtimeCallbackElement = useCallback(
    (payload: Extract<RTMessageManagedServer, { type: RTEvent.ELEMENT }>['payload']) => {
      if (payload.instanceId !== instanceId) {
        return;
      }

      // Same rule as the cursor: what they picked on another page must not stay highlighted on this one.
      if (baseElementId !== payload.rootId) {
        setElementHovered(undefined);
        setElementSelected(undefined);

        return;
      }

      switch (payload.action) {
        case 'hovered': {
          setElementHovered(payload.id);

          break;
        }

        case 'selected': {
          setElementSelected(payload.id);

          break;
        }

        default:
      }
    },
    [baseElementId, instanceId]
  );

  const refResized = useRef<ResizeObserver>(undefined);

  // A pointer at rest sends nothing: this canvas resized, it is put again on what it points at.
  useEffect(() => {
    const canvas = trackingContainerRef.current;
    if (!canvas) {
      return undefined;
    }

    const resized = new ResizeObserver(() => {
      if (refLastMove.current && refPositioned.current) {
        realtimeCallbackMouse(refLastMove.current);
      }
    });
    resized.observe(canvas);
    refResized.current = resized;

    return () => resized.disconnect();
  }, [realtimeCallbackMouse, trackingContainerRef]);

  // The canvas taken away, it is let go of at once: the cleanup above runs a paint late.
  useLayoutEffect(() => () => refResized.current?.disconnect(), []);

  // A collaborator that leaves (or a debug session that ends) must not leave a stale pointer in the store.
  useEffect(() => {
    if (!debugMode) {
      return;
    }

    return () => clearPointer();
  }, [clearPointer, debugMode]);

  // The snapshot the collaborator carries in the INIT payload: what they had hovered/selected before this
  // client existed, which no live event can deliver anymore.
  useEffect(() => {
    const { hovered, selected } = resolveElementState(elementState, baseElementId);
    setElementHovered(hovered);
    setElementSelected(selected);
  }, [baseElementId, elementState]);

  useEffect(() => {
    if (supportRealTime) {
      subscriptionsRegisterCallback(RTEvent.MOUSE, realtimeCallbackMouse, instanceId);
      subscriptionsRegisterCallback(RTEvent.ELEMENT, realtimeCallbackElement, instanceId);
    }

    return () => {
      if (supportRealTime) {
        subscriptionsUnregisterCallback(RTEvent.MOUSE, instanceId);
        subscriptionsUnregisterCallback(RTEvent.ELEMENT, instanceId);
      }
    };
  }, [
    instanceId,
    realtimeCallbackElement,
    realtimeCallbackMouse,
    subscriptionsRegisterCallback,
    subscriptionsUnregisterCallback,
    supportRealTime
  ]);

  // Asked from the header: once the page they have open is the one drawn, their cursor and what they selected are put
  // on it — events that arrived while another page was open were hidden here — and the canvas goes to them.
  useEffect(() => {
    const place = asked === instanceId ? placeOf(instanceId) : undefined;
    if (!place || place.rootId !== baseElementId) {
      return;
    }

    const target = place.mouse?.action === 'mouseMove' ? place.mouse.anchorId : place.selected;
    if (target === undefined) {
      shown(instanceId);

      return;
    }

    if (place.selected !== undefined) {
      setElementSelected(place.selected);
    }

    const started = Date.now();
    let frame = 0;
    // The page was only just opened: its element is waited for, a frame at a time, as long as the ask lasts.
    const show = () => {
      const node = cursorAnchorOf(target, { rootId: baseElementId, containerDOM: trackingContainerRef.current });
      if (!node && Date.now() - started < COLLABORATOR_ASK_MS) {
        frame = requestAnimationFrame(show);

        return;
      }

      if (node) {
        reveal(node);
        if (place.mouse) {
          realtimeCallbackMouse(place.mouse);
        }
      }

      shown(instanceId);
    };
    show();

    return () => cancelAnimationFrame(frame);
  }, [asked, baseElementId, instanceId, placeOf, realtimeCallbackMouse, shown, trackingContainerRef]);

  return (
    <div className="builder__collaborator-area">
      {elementSelected && (
        <BuilderOverlay
          refIframe={refIframe}
          id={elementSelected}
          baseElementId={baseElementId}
          mode="select"
          hideActions
          isCollaborator
          displayMode={displayMode}
          color={color}
          collaboratorName={title}
        />
      )}
      {elementHovered && elementHovered !== elementSelected && (
        <BuilderOverlay
          refIframe={refIframe}
          id={elementHovered}
          baseElementId={baseElementId}
          hideActions
          isCollaborator
          displayMode={displayMode}
          color={color}
          collaboratorName={title}
        />
      )}
      <CollaboratorCursor ref={refCursor} color={color} title={title} />
    </div>
  );
};

export default memo(CollaboratorArea);
