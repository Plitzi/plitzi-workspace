import { createContext } from 'react';

import type { ConsentAction, OptionalConsentCategory } from '@plitzi/sdk-shared/consent';

export type CookieConsentContextValue = {
  /** The categories the site asks about, besides `necessary`. */
  offered: readonly OptionalConsentCategory[];
  /** The categories ticked in the settings, before they are saved. */
  picked: ReadonlySet<OptionalConsentCategory>;
  pick: (category: OptionalConsentCategory, on: boolean) => void;
  /** Whether the categories are shown: open from "Settings", or when the visitor comes back to change their choice. */
  settingsOpen: boolean;
  act: (action: ConsentAction) => void;
  /** Edited in the builder: everything shown to be edited, and nothing decided by pressing it. */
  editing: boolean;
};

// No default: a part of the banner is drawn only inside it, and a default would hide one that is not.
const CookieConsentContext = createContext<CookieConsentContextValue | undefined>(undefined);
CookieConsentContext.displayName = 'CookieConsentContext';

export default CookieConsentContext;
