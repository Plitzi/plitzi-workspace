import { isFullViewId } from '../../panels';

import type { PanelId } from '../../panels';
import type { usePopup } from '@plitzi/plitzi-ui/Popup';

type PopupManager = Pick<
  ReturnType<typeof usePopup>['popupManager'],
  'getAll' | 'getPlacement' | 'setActive' | 'setActiveMany'
>;

/**
 * Opens one of the sidebar's entries, as a press on its rail does: in place of what its side showed — a whole view
 * (Settings, Server…) always on the left. A panel the person made a window is brought up where it is.
 */
export const activatePanel = (popupManager: PopupManager, id: PanelId): void => {
  const placement = isFullViewId(id) ? 'left' : popupManager.getPlacement(id);
  if (placement === 'left' || placement === 'right') {
    // Already on show, whatever was opened beside it on purpose stays.
    if (popupManager.getAll()[placement].some(popup => popup.id === id && popup.active)) {
      return;
    }

    popupManager.setActiveMany([id], placement);
  } else {
    popupManager.setActive(id, true);
  }
};
