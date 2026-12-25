import { use, useCallback } from 'react';

import SidebarPanelContext from '../SidebarPanelContext';

/** The section Settings opens at, as its menu remembers it (`ViewNav` named `settings`). */
export const SETTINGS_SECTION_KEY = 'builder-state.panelSections.settings';

/** The section Server opens at, kept the same way. */
export const SERVER_SECTION_KEY = 'builder-state.panelSections.server';

/** The section Assets opens at, kept the same way. */
export const ASSETS_SECTION_KEY = 'builder-state.panelSections.assets';

/** The domain Settings → Domains shows, none for the list of them. */
export const OPEN_DOMAIN_KEY = 'builder-state.domains.open';

/**
 * Opens Settings at one of its sections — and Domains at one domain — from anywhere in the builder: the publish sheet's
 * settings of a domain, the header's menu. One place says where each thing is set, and everything else sends there.
 */
const useOpenSettings = (): ((section: string, domain?: string) => void) => {
  const { openPanel } = use(SidebarPanelContext);

  return useCallback(
    (section: string, domain?: string) =>
      openPanel('settings', { section, ...(domain !== undefined ? { domain } : {}) }),
    [openPanel]
  );
};

export default useOpenSettings;
