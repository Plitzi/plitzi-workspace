import { createContext } from 'react';

/** A request to open a panel of the sidebar: its id, and how many requests came before it — each one is answered. */
export type SidebarPanelRequest = { id: string; count: number };

export type SidebarPanelContextValue = {
  request?: SidebarPanelRequest;
  /** Opens a sidebar panel by its id from anywhere in the builder, the header included — which sits outside it. */
  openPanel: (id: string) => void;
};

const SidebarPanelContext = createContext<SidebarPanelContextValue>({ openPanel: () => undefined });
SidebarPanelContext.displayName = 'SidebarPanelContext';

/** The panel the address the builder opened at asks for (`?panel=<id>`), as a link to one does — among `known`. */
export const panelAsked = (search: string, known: readonly string[]): string | undefined => {
  const asked = new URLSearchParams(search).get('panel');

  return known.find(id => id === asked);
};

export default SidebarPanelContext;
