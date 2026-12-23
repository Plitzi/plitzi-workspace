import clsx from 'clsx';
import { use, useCallback } from 'react';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import AppContext from '@pmodules/App/AppContext';
import useConnected from '@pmodules/Network/hooks/useConnected';
import QueueHealthContext from '@pmodules/Queue/QueueHealthContext';
import QueueStatusContext from '@pmodules/Queue/QueueStatusContext';

import ToolGroup, { ToolButton } from '../ToolGroup';

/** Whether what was changed is kept, and why not yet — said in words when it is not as it should be. */
const SAVE_STATES: Record<'stalled' | 'cut' | 'saving' | 'saved', { icon: string; title: string; words?: string }> = {
  stalled: {
    icon: 'fa-solid fa-triangle-exclamation',
    title: 'Plitzi does not answer. Your changes are kept in this tab and saved once it does: do not close it.',
    words: 'Not saved yet'
  },
  cut: {
    icon: 'fa-solid fa-plug-circle-xmark',
    title: 'You are not connected: what others change shows once you are back. What you change is saved then.',
    words: 'Offline'
  },
  saving: { icon: 'fas fa-sync fa-spin', title: 'Saving your changes…' },
  saved: { icon: 'fas fa-check', title: 'All changes saved' }
};

const PreviewModeButtons = () => {
  const { eventBridge } = use(EventBridgeContext);
  const { previewMode, setPreviewMode } = use(AppContext);
  const saving = use(QueueStatusContext);
  const { stalled } = use(QueueHealthContext);
  const connected = useConnected();

  const handleClickPreviewMode = useCallback(() => {
    void eventBridge.emit('builder', 'builderSetSelected', null);
    setPreviewMode(state => !state);
  }, [eventBridge, setPreviewMode]);

  const state = stalled
    ? SAVE_STATES.stalled
    : !connected
      ? SAVE_STATES.cut
      : saving
        ? SAVE_STATES.saving
        : SAVE_STATES.saved;
  const previewTitle = previewMode ? 'Back to editing' : 'Preview: use the page as a visitor would';

  return (
    <ToolGroup label="Editing">
      {/* A state, not a button: whether what was changed is kept. */}
      <span
        role={state.words ? 'status' : 'img'}
        title={state.title}
        aria-label={state.title}
        className={clsx(
          'flex h-7 min-w-7 items-center justify-center gap-1.5 text-xs font-medium whitespace-nowrap',
          state.words ? 'px-1.5 text-amber-700 dark:text-amber-300' : 'text-emerald-600 dark:text-emerald-400'
        )}
      >
        <i className={state.icon} aria-hidden />
        {state.words}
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
