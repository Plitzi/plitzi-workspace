import { usePopup } from '@plitzi/plitzi-ui/Popup';
import { use, useEffect } from 'react';

import SidebarPanelContext, { panelAsked } from '../../SidebarPanelContext';

export type SidebarPanelOpenerProps = {
  /** The panels an address may ask for (`?panel=<id>`). */
  linkable: readonly string[];
};

/**
 * Opens a sidebar panel each time one is asked for, wherever the person moved it: drawn inside the sidebar's provider,
 * which the header that asks is not. A link that opens the builder at `?panel=<id>` asks for it once, as it loads.
 */
const SidebarPanelOpener = ({ linkable }: SidebarPanelOpenerProps) => {
  const { request } = use(SidebarPanelContext);
  const { popupManager } = usePopup();

  useEffect(() => {
    const asked = panelAsked(window.location.search, linkable);
    if (asked) {
      popupManager.setActive(asked, true);
    }
    // Asked once, as the builder opens: a panel the person closes afterwards stays closed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [popupManager]);

  useEffect(() => {
    if (request) {
      popupManager.setActive(request.id, true);
    }
  }, [request, popupManager]);

  return null;
};

export default SidebarPanelOpener;
