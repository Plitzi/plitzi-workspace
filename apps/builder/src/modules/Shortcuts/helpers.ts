import { elementOf } from '@plitzi/sdk-shared/helpers';
import { altKeyName, deleteKey } from '@pmodules/Keyboard';

/** One key of a shortcut as its keycap reads — `command` puts the platform's modifier (⌘ / Ctrl) in front of it. */
export type ShortcutKey = { char: string; command?: boolean };

/** `design`: it changes the design, so it works for whoever may (`spaceUpdate`). */
export type Shortcut = { label: string; keys: ShortcutKey[]; design?: true };

export type ShortcutGroup = { title: string; shortcuts: Shortcut[] };

/**
 * Every shortcut the builder answers to, and only those: the help sheet (`?`) and the card shown while nothing is
 * selected both read this list (`shortcutGroups`), so a key that is listed is a key that works.
 */
const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: 'Canvas',
    shortcuts: [
      { label: 'Find any element', keys: [{ char: 'P', command: true }] },
      { label: 'Copy the selected element', keys: [{ char: 'C', command: true }] },
      { label: 'Paste', keys: [{ char: 'V', command: true }], design: true },
      { label: 'Duplicate the selected element', keys: [{ char: 'D', command: true }], design: true },
      { label: 'Measure distances', keys: [{ char: `Hold ${altKeyName}` }] },
      { label: 'Deselect', keys: [{ char: 'Esc' }] },
      { label: 'Delete the selected element', keys: [{ char: deleteKey }], design: true }
    ]
  },
  {
    title: 'History',
    shortcuts: [
      { label: 'Undo', keys: [{ char: 'Z', command: true }] },
      { label: 'Redo', keys: [{ char: 'Y', command: true }] }
    ]
  },
  {
    title: 'Workspace',
    shortcuts: [
      { label: 'Hide or show the side panels', keys: [{ char: '\\', command: true }] },
      { label: 'Show the keyboard shortcuts', keys: [{ char: '?' }] }
    ]
  },
  {
    title: 'Style inspector',
    shortcuts: [{ label: 'Clear the property search', keys: [{ char: 'Esc' }], design: true }]
  }
];

/** The shortcuts that work for somebody who may change the design, or may not. */
export const shortcutGroups = (designs: boolean): ShortcutGroup[] =>
  SHORTCUT_GROUPS.map(group => ({
    ...group,
    shortcuts: group.shortcuts.filter(shortcut => designs || !shortcut.design)
  })).filter(group => group.shortcuts.length > 0);

/** Where a key is text being typed, not a command: an input, a textarea, a select or anything editable. */
export const isTypingTarget = (target: EventTarget | null): boolean =>
  !!elementOf(target)?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])');

export const isHelpShortcut = (e: KeyboardEvent): boolean =>
  e.key === '?' && !e.metaKey && !e.ctrlKey && !e.altKey && !isTypingTarget(e.target);

export const isDuplicateShortcut = (e: KeyboardEvent): boolean =>
  (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'd' && !isTypingTarget(e.target);

export const isPanelsShortcut = (e: KeyboardEvent): boolean =>
  (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key === '\\';
