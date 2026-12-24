import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { useToast } from '@plitzi/plitzi-ui/Toast';
import { use, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useBuilderStore, useBuilderStoreGetter, useBuilderStoreSetter } from '@plitzi/sdk-shared/store';
import { RTEvent } from '@plitzi/sdk-shared/websockets';
import AppContext from '@pmodules/App/AppContext';
import { SKETCH_OPEN_KEY, useInSketch } from '@pmodules/App/helpers/activeView';
import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';
import WorkingPlaceContext from '@pmodules/App/WorkingPlaceContext';
import { placeUrl } from '@pmodules/Branches/helpers';
import { sharedZoom } from '@pmodules/Builder/helpers/canvasView';
import { collaboratorTitle } from '@pmodules/Collaboration/CollaborationHelper';
import FollowingBar from '@pmodules/Collaboration/components/FollowingBar';
import CollaboratorPlacesContext from '@pmodules/Collaboration/contexts/CollaboratorPlacesContext';
import {
  COLLABORATOR_ASK_MS,
  FOLLOW_ACROSS_PAGES_KEY,
  FOLLOW_AGENTS_KEY,
  placeAfterElement,
  placeAfterMouse,
  placeOfSnapshot
} from '@pmodules/Collaboration/helpers/collaboratorPlaces';
import CommentsContext from '@pmodules/Comments/CommentsContext';
import BuilderSubscriptionsContext from '@pmodules/Network/contexts/BuilderSubscriptionsContext';
import { SPACE_AREA_VIEWS } from '@pmodules/Network/helpers/spaceAreas';
import useAreasReadAgain from '@pmodules/Network/hooks/useAreasReadAgain';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import { useSpaceAccess } from '@pmodules/Space/hooks/useSpaceEntitlements';

import type { Element } from '@plitzi/sdk-shared';
import type { SpaceArea } from '@plitzi/sdk-shared/network';
import type { CollaboratorPlacesContextValue } from '@pmodules/Collaboration/contexts/CollaboratorPlacesContext';
import type { CollaboratorPlace } from '@pmodules/Collaboration/helpers/collaboratorPlaces';
import type { ReactNode } from 'react';

export type CollaboratorPlacesProviderProps = { children?: ReactNode };

const SUBSCRIBER = 'collaborator-places';

/**
 * Where every collaborator is — read off their cursor and selection as they arrive, kept out of the store so a cursor
 * never re-renders the editor — and following one: a header avatar pressed goes to the page they have open and to
 * their cursor on it (`CollaboratorArea`), then keeps the canvas with them — onto the pages they open too, when the
 * person lets it — until it is pressed again, stopped from the bar, Escape, or the person moves on their own: another
 * page opened, or the canvas scrolled or pressed (`BuilderArea`, `onOwnMove`). An agent that joins is followed at once
 * when nobody is followed yet and the person keeps it so (`FOLLOW_AGENTS_KEY`). Who is followed is looked at at their
 * zoom too, as they change it. Nobody followed, nothing moves alone.
 * In a sketch, the same following moves the sketch's view instead (`SketchEditor`); who goes to a page of the space
 * from there is followed out of the sketch, onto it, and who goes to a sketch — a person, or an agent writing on one —
 * is followed into it. Who writes something the space keeps beside its pages — a data file, an action — is followed to
 * the panel it is in, and back to the canvas once they work on it.
 */
const CollaboratorPlacesProvider = ({ children }: CollaboratorPlacesProviderProps) => {
  const { supportRealTime, subscriptionsRegisterCallback, subscriptionsUnregisterCallback } =
    use(BuilderSubscriptionsContext);
  const getCollaborators = useBuilderStoreGetter('collaboration.collaborators');
  const getSchema = useBuilderStoreGetter('schema');
  const getPageId = useBuilderStoreGetter('navigation.currentPageId');
  const getNavigate = useBuilderStoreGetter('navigation.navigate');
  const [following] = useBuilderStore('collaboration.following');
  const [pageId] = useBuilderStore('navigation.currentPageId');
  const [collaborators] = useBuilderStore('collaboration.collaborators');
  const [followAgents] = useStorage<boolean>(FOLLOW_AGENTS_KEY, true);
  const setState = useBuilderStoreSetter();
  const [acrossPages, setAcrossPages] = useStorage<boolean>(FOLLOW_ACROSS_PAGES_KEY, true);
  const { addToast } = useToast();
  const places = useRef(new Map<string, CollaboratorPlace>());
  // The collaborators here, as last seen: one not among them is joining — an agent comes back under the same
  // instanceId (one per person and client), so one that left is forgotten, and its return is a join again.
  const met = useRef(new Set<string>());
  const [asked, setAsked] = useState<string | undefined>(undefined);
  // A sketch drawn where the canvas is: following moves the sketch's view (`SketchEditor`), never the canvas's page.
  const inSketch = useInSketch();
  // The canvas's zoom: who is followed is looked at as they look, their zoom with their page.
  const { zoom: chosenZoom, followZoom } = use(AppContext);
  const zoom = sharedZoom(chosenZoom);
  // Out of a sketch, to the canvas: the way a sketch page made the space's leaves it (`SketchConvert`) — and into one.
  const { openPanel } = use(SidebarPanelContext);
  // Into a branch or out of it after whom it follows, in place — and following them on once there.
  const { go, follow: followAfterMove } = use(WorkingPlaceContext);
  const { subscriptionManager } = useBuilderNetwork();
  // Who the builder is open for: whose agents it follows as they join.
  const { viewerId } = use(CommentsContext);
  const [opened, setOpenedSketch] = useStorage<string>(SKETCH_OPEN_KEY, '');
  const openedSketch = useRef(opened);
  openedSketch.current = opened;
  const { may } = useSpaceAccess();
  // A whole view the follow opened, off the canvas: left for it when whom it follows works there again. One the person
  // opened themselves is theirs to leave.
  const offCanvas = useRef(false);
  // Read by the listeners, which are registered once.
  const followed = useRef({ following, acrossPages, inSketch, zoom });

  useEffect(() => {
    followed.current = { following, acrossPages, inSketch, zoom };
  }, [acrossPages, following, inSketch, zoom]);

  const say = useCallback(
    (message: string) => addToast(message, { appeareance: 'info', autoDismiss: true, placement: 'top-right' }),
    [addToast]
  );

  const setFollowing = useCallback(
    (instanceId: string | undefined) => setState('collaboration.following', instanceId),
    [setState]
  );

  // The page the follow itself opens. Any other opened while following is the person's own — from the pages, a link, a
  // search — and stops it: the follow would take them back the moment whom it follows moved.
  const steered = useRef<string | undefined>(undefined);
  const steer = useCallback(
    (rootId: string) => {
      steered.current = rootId;
      getNavigate()(rootId);
    },
    [getNavigate]
  );
  const lastPage = useRef(pageId);
  useEffect(() => {
    const before = lastPage.current;
    lastPage.current = pageId;
    if (pageId === before || followed.current.following === undefined) {
      return;
    }

    if (pageId === steered.current) {
      steered.current = undefined;

      return;
    }

    setFollowing(undefined);
  }, [pageId, setFollowing]);

  // Drawn again where whom it followed went: followed on from here, as before the move — once, as it is drawn.
  const resumed = useRef(false);
  useEffect(() => {
    if (followAfterMove !== undefined && !resumed.current) {
      resumed.current = true;
      setFollowing(followAfterMove);
    }
  }, [followAfterMove, setFollowing]);

  /**
   * The followed collaborator opened another page: the canvas goes there with them, when the person lets it. Followed
   * from a sketch, a page of theirs says they left it — a builder in a sketch draws no canvas, and sends no place on
   * one — so the sketch is left for the canvas too: an agent turning a sketch page into the space's was otherwise
   * followed in the sketch while it wrote the page.
   */
  const moved = useCallback(
    (instanceId: string, before: CollaboratorPlace | undefined, place: CollaboratorPlace | undefined) => {
      const { following: followedId, acrossPages: across, inSketch: sketching } = followed.current;
      if (instanceId !== followedId || !across || !place || !getSchema().pages.includes(place.rootId)) {
        return;
      }

      if (sketching || offCanvas.current) {
        offCanvas.current = false;
        openPanel('pages');
      } else if (before?.rootId === place.rootId || place.rootId === getPageId()) {
        return;
      }

      if (place.rootId !== getPageId()) {
        steer(place.rootId);
      }

      setAsked(instanceId);
    },
    [getPageId, getSchema, openPanel, steer]
  );

  /**
   * The followed collaborator works on a sketch: the Sketches view opens on it — or goes to it, from another sketch —
   * as the canvas goes to the page they open. A person's sketch presence says it, and an agent's write on one
   * (`SPACE_SKETCH_UPDATED`'s `by`): neither draws a canvas there.
   */
  const sketched = useCallback(
    (instanceId: string, sketchId: string) => {
      const { following: followedId, acrossPages: across, inSketch: sketching } = followed.current;
      if (instanceId !== followedId || !across || (sketching && openedSketch.current === sketchId)) {
        return;
      }

      offCanvas.current = false;
      setOpenedSketch(sketchId);
      if (!sketching) {
        openPanel('sketches');
      }
    },
    [openPanel, setOpenedSketch]
  );

  // What anyone writes of the space's data, actions or keys is read again here: mounted once, for the whole builder.
  useAreasReadAgain();

  /** The followed collaborator wrote something kept beside the pages: its panel opens, for who may open it. */
  const wroteArea = useCallback(
    (instanceId: string, area: SpaceArea) => {
      const { following: followedId, acrossPages: across } = followed.current;
      const { panel, section, needs } = SPACE_AREA_VIEWS[area].at;
      if (instanceId !== followedId || !across || !may(needs)) {
        return;
      }

      // A panel with sections is a whole view, drawn where the canvas is; any other sits beside it.
      offCanvas.current = section !== undefined;
      openPanel(panel, section === undefined ? undefined : { section });
    },
    [may, openPanel]
  );

  useEffect(
    () =>
      subscriptionManager.subscribe('SPACE_AREA_UPDATED', ({ area, by }) => {
        if (by) {
          wroteArea(by.instanceId, area);
        }
      }),
    [subscriptionManager, wroteArea]
  );

  useEffect(
    () =>
      subscriptionManager.subscribe('SPACE_SKETCH_UPDATED', ({ sketch, by }) => {
        if (by) {
          sketched(by.instanceId, sketch.id);
        }
      }),
    [sketched, subscriptionManager]
  );

  useEffect(() => {
    if (!supportRealTime) {
      return;
    }

    subscriptionsRegisterCallback(
      RTEvent.SKETCH,
      payload => {
        if (payload.action !== 'leave') {
          sketched(payload.instanceId, payload.sketchId);
        }
      },
      SUBSCRIBER
    );
    subscriptionsRegisterCallback(
      RTEvent.MOUSE,
      payload => {
        const before = places.current.get(payload.instanceId);
        const place = placeAfterMouse(before, payload);
        places.current.set(payload.instanceId, place);
        moved(payload.instanceId, before, place);
        // Their zoom, as they change it: what they see is the size they see it at. In a sketch, its own view.
        const { following: followedId, inSketch: sketching, zoom: own } = followed.current;
        if (
          payload.action === 'mouseMove' &&
          payload.instanceId === followedId &&
          !sketching &&
          payload.zoom > 0 &&
          Math.abs(payload.zoom - own) > 0.001
        ) {
          followZoom(payload.zoom);
        }
      },
      SUBSCRIBER
    );
    subscriptionsRegisterCallback(
      RTEvent.ELEMENT,
      payload => {
        const before = places.current.get(payload.instanceId);
        const place = placeAfterElement(before, payload);
        if (place) {
          places.current.set(payload.instanceId, place);
        }

        moved(payload.instanceId, before, place);
      },
      SUBSCRIBER
    );
    subscriptionsRegisterCallback(
      RTEvent.COLLABORATOR_DISCONNECTED,
      payload => {
        places.current.delete(payload.instanceId);
        if (followed.current.following !== payload.instanceId) {
          return;
        }

        // Gone to work elsewhere in the space — to a branch, back to the draft, to another environment — and followed
        // there: the builder moves with it, in place, and follows it on (`WorkingPlaceContext`).
        const { movedTo } = payload;
        if (movedTo && followed.current.acrossPages) {
          go(placeUrl(window.location.href, movedTo), { follow: payload.instanceId });

          return;
        }

        setFollowing(undefined);
      },
      SUBSCRIBER
    );

    return () => {
      subscriptionsUnregisterCallback(RTEvent.SKETCH, SUBSCRIBER);
      subscriptionsUnregisterCallback(RTEvent.MOUSE, SUBSCRIBER);
      subscriptionsUnregisterCallback(RTEvent.ELEMENT, SUBSCRIBER);
      subscriptionsUnregisterCallback(RTEvent.COLLABORATOR_DISCONNECTED, SUBSCRIBER);
    };
  }, [
    go,
    moved,
    setFollowing,
    followZoom,
    sketched,
    subscriptionsRegisterCallback,
    subscriptionsUnregisterCallback,
    supportRealTime
  ]);

  // An ask the canvas cannot answer — the page never drew it, the builder is previewing — is dropped, never kept for
  // a later visit to that page.
  useEffect(() => {
    if (asked === undefined) {
      return;
    }

    const timer = setTimeout(() => setAsked(undefined), COLLABORATOR_ASK_MS);

    return () => clearTimeout(timer);
  }, [asked]);

  const placeOf = useCallback(
    (instanceId: string) =>
      places.current.get(instanceId) ??
      placeOfSnapshot(getCollaborators().find(collaborator => collaborator.instanceId === instanceId)),
    [getCollaborators]
  );

  /** Goes to where a collaborator is now: the page they have open, and their cursor or what they selected on it. */
  const goTo = useCallback(
    (instanceId: string, place: CollaboratorPlace) => {
      if (place.rootId !== getPageId()) {
        const schema = getSchema();
        if (!schema.pages.includes(place.rootId)) {
          const collaborator = getCollaborators().find(each => each.instanceId === instanceId);
          const name = collaborator ? collaboratorTitle(collaborator) : 'This collaborator';
          const label = (schema.flat[place.rootId] as Element | undefined)?.definition.label ?? place.rootId;
          say(`${name} is editing ${label}, which is not a page. Open it to see them there`);

          return;
        }

        steer(place.rootId);
      }

      setAsked(instanceId);
    },
    [getCollaborators, getPageId, getSchema, say, steer]
  );

  const unfollow = useCallback(() => setFollowing(undefined), [setFollowing]);

  const follow = useCallback(
    (instanceId: string) => {
      if (followed.current.following === instanceId) {
        setFollowing(undefined);

        return;
      }

      setFollowing(instanceId);
      // In a sketch, the sketch's view goes with them; the canvas's page is left as it is.
      if (followed.current.inSketch) {
        return;
      }

      // Not seen anywhere yet — an agent between changes: the canvas goes with them from their next.
      const place = placeOf(instanceId);
      if (place) {
        goTo(instanceId, place);
      }
    },
    [goTo, placeOf, setFollowing]
  );

  // An agent of the person's own joining is followed at once — never in place of whom they already follow, and never
  // again once they stopped following it: only as it joins. Another member's agent never is: with several people and
  // their agents on a space, the canvas would go after each in turn. Until the builder knows who it is open for, no
  // one joining is taken as met — an agent of theirs that came first is followed once it knows.
  useEffect(() => {
    if (viewerId === null) {
      return;
    }

    const joined = collaborators.filter(collaborator => !met.current.has(collaborator.instanceId));
    met.current = new Set(collaborators.map(collaborator => collaborator.instanceId));

    const agent = joined.find(collaborator => collaborator.agent !== undefined && collaborator.user.id === viewerId);
    if (agent && followAgents && following === undefined) {
      follow(agent.instanceId);
    }
  }, [collaborators, follow, followAgents, following, viewerId]);

  // Escape stops following, as the bar's Stop does.
  useEffect(() => {
    if (following === undefined) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setFollowing(undefined);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [following, setFollowing]);

  const shown = useCallback(
    (instanceId: string) => setAsked(current => (current === instanceId ? undefined : current)),
    []
  );

  const value = useMemo<CollaboratorPlacesContextValue>(
    () => ({ placeOf, asked, shown, following, follow, unfollow, acrossPages, setAcrossPages }),
    [acrossPages, asked, follow, following, placeOf, setAcrossPages, shown, unfollow]
  );

  return (
    <CollaboratorPlacesContext value={value}>
      {children}
      {/* In a sketch, drawn by the sketch over its tray: here it would cover the tray's tools. */}
      {!inSketch && <FollowingBar />}
    </CollaboratorPlacesContext>
  );
};

export default CollaboratorPlacesProvider;
