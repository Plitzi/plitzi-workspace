import { use, useCallback } from 'react';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import AppContext from '@pmodules/App/AppContext';
import QueueStatusContext from '@pmodules/Queue/QueueStatusContext';

import ToolGroup, { ToolButton } from '../ToolGroup';

const PreviewModeButtons = () => {
  const { eventBridge } = use(EventBridgeContext);
  const { previewMode, setPreviewMode } = use(AppContext);
  const queueProcessing = use(QueueStatusContext);

  const handleClickPreviewMode = useCallback(() => {
    void eventBridge.emit('builder', 'builderSetSelected', null);
    setPreviewMode(state => !state);
  }, [eventBridge, setPreviewMode]);

  const saveTitle = queueProcessing ? 'Saving your changes…' : 'All changes saved';
  const previewTitle = previewMode ? 'Back to editing' : 'Preview: use the page as a visitor would';

  return (
    <ToolGroup label="Editing">
      {/* A state, not a button: whether what was changed is kept. */}
      <span
        role="img"
        title={saveTitle}
        aria-label={saveTitle}
        className="flex size-7 items-center justify-center text-emerald-600 dark:text-emerald-400"
      >
        <i className={queueProcessing ? 'fas fa-sync fa-spin' : 'fas fa-check'} aria-hidden />
      </span>
      <ToolButton
        icon={previewMode ? 'fa-solid fa-pen' : 'fa-solid fa-eye'}
        title={previewTitle}
        onClick={handleClickPreviewMode}
      />
    </ToolGroup>
  );
};

export default PreviewModeButtons;
