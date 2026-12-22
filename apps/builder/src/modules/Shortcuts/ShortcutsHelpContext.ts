import { createContext } from 'react';

export type ShortcutsHelpContextValue = {
  openHelp: () => void;
  toggleHelp: () => void;
};

/** The sheet of every shortcut, opened from the header's menu as from the canvas: the header is outside the panels. */
const ShortcutsHelpContext = createContext<ShortcutsHelpContextValue>({ openHelp: () => {}, toggleHelp: () => {} });
ShortcutsHelpContext.displayName = 'ShortcutsHelpContext';

export default ShortcutsHelpContext;
