import IconGroup from '@plitzi/plitzi-ui/IconGroup';
import { use, useCallback } from 'react';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { ACTIVITY_PANEL_ID } from '@pmodules/History';
import UndoableContext from '@pmodules/Undoable/UndoableContext';

import CanvasControlsContext from '../../CanvasControlsContext';
import SidebarPanelContext from '../../SidebarPanelContext';

/**
 * Undo and redo of what is in the canvas's place — the space's changes, or a view's own (a sketch) when it hands the
 * header its controls — and the space's activity beside them.
 */
const HistoryButtons = () => {
  const { eventBridge } = use(EventBridgeContext);
  const space = use(UndoableContext);
  const { controls } = use(CanvasControlsContext);
  const { openPanel } = use(SidebarPanelContext);
  const canUndo = controls ? controls.canUndo : space.canUndo;
  const canRedo = controls ? controls.canRedo : space.canRedo;

  const handleClickUndo = useCallback(() => {
    if (controls) {
      controls.undo();

      return;
    }

    void eventBridge.emit('builder', 'builderSetSelected', null);
    space.undoableUndo();
  }, [controls, eventBridge, space]);

  const handleClickRedo = useCallback(() => {
    if (controls) {
      controls.redo();

      return;
    }

    void eventBridge.emit('builder', 'builderSetSelected', null);
    space.undoableRedo();
  }, [controls, eventBridge, space]);

  const handleActivity = useCallback(() => openPanel(ACTIVITY_PANEL_ID), [openPanel]);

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
      {/* Comments and reviews waiting on the reader are the inbox's "For you", counted on its bell: one place. */}
    </IconGroup>
  );
};

export default HistoryButtons;
