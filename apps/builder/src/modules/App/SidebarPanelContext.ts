import { createContext } from 'react';

/** Where Settings opens: one of its sections, and — in Domains — one domain, an empty one for the list. */
export type SettingsPlace = { section: string; domain?: string };

/**
 * A request to open a panel of the sidebar: its id, how many requests came before it — each one is answered — and, for
 * Settings, where it opens.
 */
export type SidebarPanelRequest = { id: string; count: number; at?: SettingsPlace };

export type SidebarPanelContextValue = {
  request?: SidebarPanelRequest;
  /** Opens a sidebar panel by its id from anywhere in the builder, the header included — which sits outside it. */
  openPanel: (id: string, at?: SettingsPlace) => void;
};

const SidebarPanelContext = createContext<SidebarPanelContextValue>({ openPanel: () => undefined });
SidebarPanelContext.displayName = 'SidebarPanelContext';

/** The panel the address the builder opened at asks for (`?panel=<id>`), as a link to one does — among `known`. */
export const panelAsked = (search: string, known: readonly string[]): string | undefined => {
  const asked = new URLSearchParams(search).get('panel');

  return known.find(id => id === asked);
};

export default SidebarPanelContext;
