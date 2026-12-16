import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { use, useCallback } from 'react';

import SidebarPanelContext from '../SidebarPanelContext';

/** The section Settings opens at, as its menu remembers it (`ViewNav` named `settings`). */
export const SETTINGS_SECTION_KEY = 'builder-state.panelSections.settings';

/** The domain Settings → Domains shows, none for the list of them. */
export const OPEN_DOMAIN_KEY = 'builder-state.domains.open';

/**
 * Opens Settings at one of its sections — and Domains at one domain — from anywhere in the builder: the publish sheet's
 * settings of a domain, the header's menu. One place says where each thing is set, and everything else sends there.
 */
const useOpenSettings = (): ((section: string, domain?: string) => void) => {
  const { openPanel } = use(SidebarPanelContext);
  const [, setSection] = useStorage<string>(SETTINGS_SECTION_KEY, '');
  const [, setDomain] = useStorage<string>(OPEN_DOMAIN_KEY, '');

  return useCallback(
    (section: string, domain?: string) => {
      setSection(section);
      if (domain !== undefined) {
        setDomain(domain);
      }

      openPanel('settings');
    },
    [openPanel, setDomain, setSection]
  );
};

export default useOpenSettings;
