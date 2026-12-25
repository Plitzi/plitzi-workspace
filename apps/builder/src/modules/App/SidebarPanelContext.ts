import { createContext } from 'react';

import { isPanelId, PANELS } from './panels';

import type { PanelId } from './panels';

/** Where a panel with sections opens: one of them, and — in Domains — one domain, an empty one for the list. */
export type PanelPlace = { section: string; domain?: string };

/**
 * A request to open a panel of the sidebar: its id, how many requests came before it — each one is answered — and, for
 * one with sections, where it opens.
 */
export type SidebarPanelRequest = { id: PanelId; count: number; at?: PanelPlace };

export type SidebarPanelContextValue = {
  request?: SidebarPanelRequest;
  /** Opens a sidebar panel by its id from anywhere in the builder, the header included — which sits outside it. */
  openPanel: (id: PanelId, at?: PanelPlace) => void;
};

const SidebarPanelContext = createContext<SidebarPanelContextValue>({ openPanel: () => undefined });
SidebarPanelContext.displayName = 'SidebarPanelContext';

/** The panel the address the builder opened at asks for (`?panel=<id>`), as a link to one does — among the linkable. */
export const panelAsked = (search: string): PanelId | undefined => {
  const asked = new URLSearchParams(search).get('panel');

  return isPanelId(asked) && PANELS[asked].linkable ? asked : undefined;
};

export default SidebarPanelContext;
