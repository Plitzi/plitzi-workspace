export const isMac = typeof navigator !== 'undefined' && /mac/i.test(navigator.platform);

/** The modifier a shortcut is written with on this machine: the command key on a Mac, Control everywhere else. */
export const modifierKey = isMac ? '⌘' : 'Ctrl';

/** The Shift key as this machine writes it in a shortcut. */
export const shiftKey = isMac ? '⇧' : 'Shift';

export type ShortcutModifier = 'mod' | 'shift' | 'alt';

/** Each modifier as this machine writes it, in the order it writes them: `⌥⇧⌘` on a Mac, `Ctrl+Alt+Shift` elsewhere. */
const MODIFIERS: readonly [ShortcutModifier, string][] = isMac
  ? [
      ['alt', '⌥'],
      ['shift', shiftKey],
      ['mod', modifierKey]
    ]
  : [
      ['mod', modifierKey],
      ['alt', 'Alt'],
      ['shift', shiftKey]
    ];

/** A shortcut as this machine writes it: `⇧⌘G` on a Mac, `Ctrl+Shift+G` everywhere else. */
export const shortcutOf = (modifiers: readonly ShortcutModifier[], key: string): string =>
  [...MODIFIERS.filter(([name]) => modifiers.includes(name)).map(([, written]) => written), key].join(isMac ? '' : '+');

/** A shortcut with the machine's own modifier alone: `⌘C` on a Mac, `Ctrl+C` everywhere else. */
export const withModifier = (key: string): string => shortcutOf(['mod'], key);

/** The key that removes what is selected, as its keycap reads. */
export const deleteKey = isMac ? '⌫' : 'Del';

/** The Alt key by the name its keycap has: Option on a Mac. */
export const altKeyName = isMac ? 'Option' : 'Alt';
