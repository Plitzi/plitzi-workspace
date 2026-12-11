import IconGroup from '@plitzi/plitzi-ui/IconGroup';
import { use, useCallback } from 'react';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { COMMENTS_PANEL_ID } from '@pmodules/Comments';
import { ACTIVITY_PANEL_ID } from '@pmodules/History';
import UndoableContext from '@pmodules/Undoable/UndoableContext';

import SidebarPanelContext from '../../SidebarPanelContext';

const HistoryButtons = () => {
  const { eventBridge } = use(EventBridgeContext);
  const { canRedo, canUndo, undoableRedo, undoableUndo } = use(UndoableContext);
  const { openPanel } = use(SidebarPanelContext);

  const handleClickUndo = useCallback(() => {
    void eventBridge.emit('builder', 'builderSetSelected', null);
    undoableUndo();
  }, [undoableUndo, eventBridge]);

  const handleClickRedo = useCallback(() => {
    void eventBridge.emit('builder', 'builderSetSelected', null);
    undoableRedo();
  }, [undoableRedo, eventBridge]);

  const handleActivity = useCallback(() => openPanel(ACTIVITY_PANEL_ID), [openPanel]);

  const handleComments = useCallback(() => openPanel(COMMENTS_PANEL_ID), [openPanel]);

  return (
    <IconGroup className="h-8" size="md" gap={4}>
      <IconGroup.Icon
        icon="fa-solid fa-rotate-left"
        title="Undo"
        cursor="pointer"
        disabled={!canUndo}
        onClick={handleClickUndo}
      />
      <IconGroup.Icon
        icon="fa-solid fa-rotate-right"
        title="Redo"
        cursor="pointer"
        disabled={!canRedo}
        onClick={handleClickRedo}
      />
      <IconGroup.Separator />
      {/* Beside undo and redo: this session's steps are those two, and everything the space went through is this one. */}
      <IconGroup.Icon icon="fa-solid fa-clock-rotate-left" title="Activity" cursor="pointer" onClick={handleActivity} />
      <IconGroup.Icon icon="fa-regular fa-comment" title="Comments" cursor="pointer" onClick={handleComments} />
    </IconGroup>
  );
};

export default HistoryButtons;
