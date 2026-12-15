import { useCallback, useEffect } from 'react';

import { commandOf, isTyping } from '../helpers/keys';

import type { SketchCommands } from './useSketchCommands';
import type { RefObject } from 'react';

/**
 * The sketch's keys while it has the focus — a design tool's: arrows nudge (⇧ by 10), ⌫ deletes, ⌘D duplicates,
 * ⌘C/⌘V copy and paste, ⌥⌘C/⌥⌘V copy a look and put it on others, ⌘G and ⇧⌘G group and ungroup, ⌘[ and ⌘] send back
 * and bring forward, ⌘A selects the page's all, Escape lets go, ⌘Z and ⇧⌘Z undo and redo. A key in a field is the
 * field's.
 */
const useSketchKeys = (
  commands: SketchCommands,
  /** The editor: keys pressed in it, or with nothing focused, are the sketch's. */
  root: RefObject<HTMLElement | null>
): void => {
  const { run, can } = commands;

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      // Heard on the window — a press on the sketch focuses nothing — but only when the focus is the sketch's.
      const { target } = e;
      const ours =
        target === window.document.body || (target instanceof Node && root.current?.contains(target) === true);
      if (!ours || isTyping(target)) {
        return;
      }

      // ⌘V is the paste event's: a picture or words from elsewhere are read there, a copy of the sketch's here.
      const command =
        commandOf(e) ??
        ((e.metaKey || e.ctrlKey) && !e.altKey && e.code === 'KeyV' && can('paste')
          ? { type: 'paste' as const }
          : undefined);
      if (command && run(command)) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    [can, root, run]
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);
};

export default useSketchKeys;
