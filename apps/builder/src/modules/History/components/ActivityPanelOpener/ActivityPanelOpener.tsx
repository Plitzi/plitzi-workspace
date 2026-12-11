import { usePopup } from '@plitzi/plitzi-ui/Popup';
import { use, useEffect } from 'react';

import ActivityPanelContext, { ACTIVITY_PANEL_ID, activityAsked } from '../../ActivityPanelContext';

/**
 * Opens the Activity panel each time it is asked to, wherever the person moved it: drawn inside the sidebar's provider,
 * which the header that asks is not. A link that opens the builder at `?panel=activity` asks for it once, as it loads.
 */
const ActivityPanelOpener = () => {
  const { openRequests } = use(ActivityPanelContext);
  const { popupManager } = usePopup();

  useEffect(() => {
    if (activityAsked(window.location.search)) {
      popupManager.setActive(ACTIVITY_PANEL_ID, true);
    }
  }, [popupManager]);

  useEffect(() => {
    if (openRequests > 0) {
      popupManager.setActive(ACTIVITY_PANEL_ID, true);
    }
  }, [openRequests, popupManager]);

  return null;
};

export default ActivityPanelOpener;
