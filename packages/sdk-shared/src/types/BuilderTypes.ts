import type { WorkingPlace } from '../branches';

export type SubscriptionCollaboratorElement = { elementId: string; rootId: string };

// Where a collaborator's cursor currently is, in canvas coordinates, mirrored into the store for the devtools
// ONLY. The cursor itself is drawn imperatively — a pointer must never take the render path — so nothing but an
// inspector reads this, and nothing writes it unless debug mode is on.
export type SubscriptionCollaboratorPointer = { rootId: string; anchorId?: string; x: number; y: number };

export type SubscriptionCollaboratorElementState = {
  hovered?: SubscriptionCollaboratorElement;
  selected?: SubscriptionCollaboratorElement;
};

export type AgentDoing = 'reading' | 'editing';

export type SubscriptionCollaborator = {
  color: string;
  /** Who it is: an agent's, the member it acts for — the same `id` as theirs. */
  user: { id?: number; firstName: string; surName: string };
  instanceId: string;
  // What this collaborator has hovered/selected right now, kept with the connection so someone joining (or
  // reloading) later still sees it — the live event only ever reaches whoever was already connected.
  elementState?: SubscriptionCollaboratorElementState;
  /**
   * Present when the collaborator is an agent working over the MCP — `user.firstName` is then the application
   * (`Claude`) and `for` the member it acts for. Its cursor is the builder's own, over a change of its being played as
   * it arrives; what it changed last is what it has selected, and it leaves once it has called nothing for a while.
   * `doing`: whether it reads the space or changes it, as of its last calls — none, from a server that does not say.
   */
  agent?: { for: string; doing?: AgentDoing };
};

/**
 * A collaborator gone from where the builder works: left — or moved elsewhere in the space (`movedTo`: another
 * environment, or a branch of it), as an agent does when it goes to work on a branch. Who follows it goes there too.
 */
export type SubscriptionCollaboratorGone = SubscriptionCollaborator & {
  movedTo?: WorkingPlace;
};
