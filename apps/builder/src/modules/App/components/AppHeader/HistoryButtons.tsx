import { use, useCallback } from 'react';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import UndoableContext from '@pmodules/Undoable/UndoableContext';

import CanvasControlsContext from '../../CanvasControlsContext';
import ToolGroup, { ToolButton } from '../ToolGroup';

/**
 * Undo and redo of what is in the canvas's place — the space's changes, or a view's own (a sketch) when it hands the
 * header its controls. Everything the space went through is the Activity panel's, one press away on the right.
 */
const HistoryButtons = () => {
  const { eventBridge } = use(EventBridgeContext);
  const space = use(UndoableContext);
  const { controls } = use(CanvasControlsContext);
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

  return (
    <ToolGroup label="History">
      <ToolButton icon="fa-solid fa-rotate-left" title="Undo" disabled={!canUndo} onClick={handleClickUndo} />
      <ToolButton icon="fa-solid fa-rotate-right" title="Redo" disabled={!canRedo} onClick={handleClickRedo} />
    </ToolGroup>
  );
};

export default HistoryButtons;
