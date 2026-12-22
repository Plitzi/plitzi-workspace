import { useCallback, useMemo, useState } from 'react';

import ShortcutsHelp from './components/ShortcutsHelp';
import ShortcutsHelpContext from './ShortcutsHelpContext';

import type { ReactNode } from 'react';

export type ShortcutsHelpProviderProps = { children?: ReactNode };

/** Draws the shortcuts' sheet for whoever opens it: the header, the canvas or the `?` key. */
const ShortcutsHelpProvider = ({ children }: ShortcutsHelpProviderProps) => {
  const [open, setOpen] = useState(false);
  const openHelp = useCallback(() => setOpen(true), []);
  const toggleHelp = useCallback(() => setOpen(state => !state), []);
  const handleClose = useCallback(() => setOpen(false), []);
  const value = useMemo(() => ({ openHelp, toggleHelp }), [openHelp, toggleHelp]);

  return (
    <ShortcutsHelpContext value={value}>
      {children}
      <ShortcutsHelp open={open} onClose={handleClose} />
    </ShortcutsHelpContext>
  );
};

export default ShortcutsHelpProvider;
