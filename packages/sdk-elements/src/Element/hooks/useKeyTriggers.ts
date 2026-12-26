import { useEffect, useMemo } from 'react';

import { elementOf, isFieldEditing, KEY_TRIGGER, keyPressCombo, parseKeys } from '@plitzi/sdk-shared/helpers';
import { usePlitzi } from '@plitzi/sdk-shared/hooks';

import type { InteractionsManagerApi, ElementInteraction } from '@plitzi/sdk-shared';
import type { KeyTriggerPayload } from '@plitzi/sdk-shared/helpers';

/** Where a key press is somebody typing, not a shortcut. */
const EDITABLE = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]';

const isTyping = (target: EventTarget | null): boolean => Boolean(elementOf(target)?.closest(EDITABLE));

const isMac = (): boolean => /Mac|iPhone|iPad|iPod/.test(navigator.userAgent);

export type UseKeyTriggersProps = {
  id: string;
  interactions?: Record<string, ElementInteraction>;
  previewMode: boolean;
  interactionsManager: InteractionsManagerApi;
};

/**
 * The element's keyboard shortcuts: its `onKey` flows, heard on the window for as long as it is mounted.
 *
 * On the window rather than the element, because a shortcut is for the page — nobody focuses a map before pressing
 * `+`. A press while typing in a field is the field's, unless it holds Ctrl, ⌘ or Alt or is Escape — and even then
 * the field keeps its own editing (⌘A, ⌘Z, ⌘C/⌘V, moving by word: `isFieldEditing`). A press that
 * matches is the shortcut's alone: the browser's own use of the key (an arrow scrolling the page) does not happen.
 *
 * In the builder the page is drawn in a frame, a window of its own, where a press on it goes: heard there too.
 */
const useKeyTriggers = ({ id, interactions, previewMode, interactionsManager }: UseKeyTriggersProps): void => {
  const { utils } = usePlitzi();
  const specs = useMemo(
    () => [
      ...new Set(
        Object.values(interactions ?? {}).flatMap(node => {
          const { keys } = node.params;

          return node.type === 'trigger' && node.action === KEY_TRIGGER && node.enabled && typeof keys === 'string'
            ? [keys]
            : [];
        })
      )
    ],
    [interactions]
  );

  useEffect(() => {
    if (!previewMode || !specs.length) {
      return undefined;
    }

    const mac = isMac();
    const listening = specs.map(spec => ({ spec, combos: parseKeys(spec, mac).combos }));
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.isComposing) {
        return;
      }

      const key = keyPressCombo(event);
      const held = event.ctrlKey || event.metaKey || event.altKey;
      if (isTyping(event.target) && ((!held && key !== 'escape') || isFieldEditing(key))) {
        return;
      }

      const shortcuts = listening.filter(entry => entry.combos.includes(key)).map(entry => entry.spec);
      if (!shortcuts.length) {
        return;
      }

      event.preventDefault();
      const payload: KeyTriggerPayload = { key, shortcuts };
      void interactionsManager.interactionTrigger(id, KEY_TRIGGER, payload);
    };

    const views = new Set([window, utils.getWindow() ?? window]);
    views.forEach(view => view.addEventListener('keydown', onKeyDown));

    return () => views.forEach(view => view.removeEventListener('keydown', onKeyDown));
  }, [id, interactionsManager, previewMode, specs, utils]);
};

export default useKeyTriggers;
