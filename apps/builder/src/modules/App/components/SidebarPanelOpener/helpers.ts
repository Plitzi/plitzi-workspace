import { isFullViewId } from '../../helpers/utils';

import type { usePopup } from '@plitzi/plitzi-ui/Popup';

type PopupManager = Pick<ReturnType<typeof usePopup>['popupManager'], 'setActive' | 'setActiveMany'>;

/**
 * Opens one of the sidebar's entries: a panel joins those open on its side; a whole view (Settings, Server…) takes the
 * side alone — added beside an open panel, it stood behind it and the canvas stayed.
 */
export const activatePanel = (popupManager: PopupManager, id: string): void => {
  if (isFullViewId(id)) {
    popupManager.setActiveMany([id], 'left');
  } else {
    popupManager.setActive(id, true);
  }
};
