import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { usePopup } from '@plitzi/plitzi-ui/Popup';
import { use, useEffect, useState } from 'react';

import { activatePanel } from './helpers';
import { OPEN_DOMAIN_KEY, SERVER_SECTION_KEY, SETTINGS_SECTION_KEY } from '../../hooks/useOpenSettings';
import SidebarPanelContext, { panelAsked } from '../../SidebarPanelContext';

export type SidebarPanelOpenerProps = {
  /** The panels an address may ask for (`?panel=<id>`). */
  linkable: readonly string[];
};

/**
 * Opens a sidebar panel each time one is asked for, wherever the person moved it: drawn inside the sidebar's provider,
 * which the header that asks is not. A link that opens the builder at `?panel=<id>` asks for it once, as it loads.
 *
 * Where Settings or Server opens is kept here, never by whoever asks: the storage keeps a value in an effect after the render, and
 * the one asking is often gone by then (the Publish sheet closing, the Security section left for Domains).
 */
const SidebarPanelOpener = ({ linkable }: SidebarPanelOpenerProps) => {
  const { request } = use(SidebarPanelContext);
  const { popupManager } = usePopup();
  const [, setSettingsSection] = useStorage<string>(SETTINGS_SECTION_KEY, '');
  const [, setServerSection] = useStorage<string>(SERVER_SECTION_KEY, '');
  const [, setOpenDomain] = useStorage<string>(OPEN_DOMAIN_KEY, '');
  // A panel opened once where it opens is kept: the storage's own effects, declared above, run before the one below.
  const [due, setDue] = useState<string>();

  useEffect(() => {
    const asked = panelAsked(window.location.search, linkable);
    if (asked) {
      activatePanel(popupManager, asked);
    }
    // Asked once, as the builder opens (`linkable` is a constant): a panel the person closes afterwards stays closed.
  }, [linkable, popupManager]);

  useEffect(() => {
    if (!request) {
      return;
    }

    if (!request.at) {
      activatePanel(popupManager, request.id);

      return;
    }

    const setSection = request.id === 'server' ? setServerSection : setSettingsSection;
    setSection(request.at.section);
    if (request.at.domain !== undefined) {
      setOpenDomain(request.at.domain);
    }

    setDue(request.id);
  }, [request, popupManager, setOpenDomain, setServerSection, setSettingsSection]);

  useEffect(() => {
    if (due) {
      activatePanel(popupManager, due);
      setDue(undefined);
    }
  }, [due, popupManager]);

  return null;
};

export default SidebarPanelOpener;
