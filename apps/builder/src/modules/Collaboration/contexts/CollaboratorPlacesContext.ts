import { createContext } from 'react';

import type { CollaboratorPlace } from '@pmodules/Collaboration/helpers/collaboratorPlaces';

export type CollaboratorPlacesContextValue = {
  /** Where a collaborator was last seen: their root, their cursor on it, what they selected — or nothing yet. */
  placeOf: (instanceId: string) => CollaboratorPlace | undefined;
  /** The collaborator the canvas is asked to show, until it has (`shown`). */
  asked?: string;
  shown: (instanceId: string) => void;
  /** The collaborator followed: the canvas goes where they are, and with them as they work. */
  following?: string;
  /** Follows a collaborator — going to where they are now — or, followed already, stops. */
  follow: (instanceId: string) => void;
  unfollow: () => void;
  /** Whether following goes onto the pages they open, or stays on the one open. */
  acrossPages: boolean;
  setAcrossPages: (acrossPages: boolean) => void;
};

const CollaboratorPlacesContext = createContext<CollaboratorPlacesContextValue>({
  placeOf: () => undefined,
  shown: () => undefined,
  follow: () => undefined,
  unfollow: () => undefined,
  acrossPages: true,
  setAcrossPages: () => undefined
});
CollaboratorPlacesContext.displayName = 'CollaboratorPlacesContext';

export default CollaboratorPlacesContext;
