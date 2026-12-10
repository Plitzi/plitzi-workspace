import type { SubscriptionCollaborator } from '@plitzi/sdk-shared';
import type { RTEvent, RTMessageManagedServer } from '@plitzi/sdk-shared/websockets';

/** How long the canvas has to show a collaborator it was asked for — their page drawn, their element on it. */
export const COLLABORATOR_ASK_MS = 3000;

/**
 * Whether the canvas follows a collaborator onto the pages they open, or stays on the one open while they work on
 * another: the person's to choose, kept in this browser (an agent often works on several pages at once).
 */
export const FOLLOW_ACROSS_PAGES_KEY = 'builder-state.collaboration.followAcrossPages';

/** Whether an agent that joins the space is followed at once, when nobody is followed yet: the person's to choose. */
export const FOLLOW_AGENTS_KEY = 'builder-state.collaboration.followAgents';

export type CollaboratorMouse = Extract<RTMessageManagedServer, { type: RTEvent.MOUSE }>['payload'];
export type CollaboratorElement = Extract<RTMessageManagedServer, { type: RTEvent.ELEMENT }>['payload'];

/**
 * Where a collaborator is: the root they have open — a page, or a layout or component being edited — their cursor on
 * it while it is there (the last move, as it arrived), and what they have selected on it.
 */
export type CollaboratorPlace = { rootId: string; mouse?: CollaboratorMouse; selected?: string };

/**
 * A collaborator's place after one of their events. Another root is another place: what they pointed at and selected
 * on the one they left stays there. Their cursor leaving the canvas leaves them on the root, cursor gone.
 */
export const placeAfterMouse = (place: CollaboratorPlace | undefined, mouse: CollaboratorMouse): CollaboratorPlace => {
  const kept = place?.rootId === mouse.rootId ? place : undefined;
  if (mouse.action === 'mouseLeave') {
    return { rootId: mouse.rootId, ...(kept?.selected === undefined ? {} : { selected: kept.selected }) };
  }

  // Entering says where, not at what: the cursor is placed by the move that follows it.
  const at = mouse.action === 'mouseMove' ? mouse : kept?.mouse;

  return {
    rootId: mouse.rootId,
    ...(at === undefined ? {} : { mouse: at }),
    ...(kept?.selected === undefined ? {} : { selected: kept.selected })
  };
};

/** …and after what they selected: a root change publishes the selection cleared, which says the root they went to. */
export const placeAfterElement = (
  place: CollaboratorPlace | undefined,
  element: CollaboratorElement
): CollaboratorPlace | undefined => {
  if (element.action !== 'selected') {
    return place;
  }

  const kept = place?.rootId === element.rootId ? place : undefined;

  return {
    rootId: element.rootId,
    ...(kept?.mouse === undefined ? {} : { mouse: kept.mouse }),
    ...(element.id === undefined ? {} : { selected: element.id })
  };
};

/** What a collaborator who has sent nothing since this builder connected had selected then: their only known place. */
export const placeOfSnapshot = (collaborator: SubscriptionCollaborator | undefined): CollaboratorPlace | undefined => {
  const selected = collaborator?.elementState?.selected;

  return selected?.rootId ? { rootId: selected.rootId, selected: selected.elementId } : undefined;
};
