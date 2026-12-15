import { createContext } from 'react';

/**
 * How the builder moves between the draft and a branch without a page load: `go` takes it to an address of its own
 * page (`?branch=<name>`, or none for the draft), and the builder works on what it names from then on — its documents,
 * its subscriptions, its realtime room — drawn again under the same page, its scripts and assets kept. `reload` draws it
 * again where it is, read fresh. `follow` is whom it follows there: the collaborator it went after, kept across the move.
 */
export type WorkingPlaceContextValue = {
  go: (href: string, options?: { follow?: string }) => void;
  reload: () => void;
  /** Whom the builder was following as it moved, to follow again once it is drawn where they went. */
  follow?: string;
};

const WorkingPlaceContext = createContext<WorkingPlaceContextValue>({
  go: href => window.location.assign(href),
  reload: () => window.location.reload()
});
WorkingPlaceContext.displayName = 'WorkingPlaceContext';

export default WorkingPlaceContext;
