import { PopupSidePanel, usePopup } from '@plitzi/plitzi-ui/Popup';
import { useCallback } from 'react';

import Rail from './components/Rail';
import { RAIL_WIDTH } from './helpers';

export type SidePanelProps = {
  placement: 'left' | 'right';
  /** The widths of the whole side, its rail included. */
  minWidth: number;
  maxWidth: number;
  width: number;
  onResize: (width: number) => void;
};

/**
 * One side of the builder: its rail — every panel by its icon and its name — and the panels open beside it. The rail is
 * the builder's own, the kit's having icons alone; the panels are the kit's.
 */
const SidePanel = ({ placement, minWidth, maxWidth, width, onResize }: SidePanelProps) => {
  const { popups, popupActiveIds } = usePopup(placement);
  const handleResize = useCallback((panel: number) => onResize(panel + RAIL_WIDTH), [onResize]);
  // A whole view (Settings, Server) is drawn in the canvas's place: open, it has no panel here.
  const showsPanels = popups.some(({ id, component }) => popupActiveIds.includes(id) && Boolean(component));
  const rail = popups.length > 0 && <Rail placement={placement} />;

  return (
    <>
      {placement === 'left' && rail}
      {showsPanels && (
        <PopupSidePanel
          size="md"
          className="max-h-[calc(100vh-48px)] overflow-y-auto"
          placementTabs={placement}
          placement={placement}
          showSidebar={false}
          minWidth={minWidth - RAIL_WIDTH}
          maxWidth={maxWidth - RAIL_WIDTH}
          width={width - RAIL_WIDTH}
          onResize={handleResize}
        />
      )}
      {placement === 'right' && rail}
    </>
  );
};

export default SidePanel;
