import { useCallback, useMemo, useState } from 'react';

import SidebarPanelContext from './SidebarPanelContext';

import type { PanelId } from './panels';
import type { PanelPlace, SidebarPanelRequest } from './SidebarPanelContext';
import type { ReactNode } from 'react';

export type SidebarPanelProviderProps = { children: ReactNode };

/** Carries a request to open a sidebar panel from where it is made to the sidebar that shows it. */
const SidebarPanelProvider = ({ children }: SidebarPanelProviderProps) => {
  const [request, setRequest] = useState<SidebarPanelRequest | undefined>();

  const openPanel = useCallback(
    (id: PanelId, at?: PanelPlace) =>
      setRequest(previous => ({ id, count: (previous?.count ?? 0) + 1, ...(at ? { at } : {}) })),
    []
  );

  const value = useMemo(() => ({ ...(request ? { request } : {}), openPanel }), [openPanel, request]);

  return <SidebarPanelContext value={value}>{children}</SidebarPanelContext>;
};

export default SidebarPanelProvider;
