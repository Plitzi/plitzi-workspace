import { use, useCallback } from 'react';

import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';

export type AgentSkillsLinkProps = {
  /** The panel it is in closes as it goes: what it opens is behind it. */
  onOpened: () => void;
};

/** The way from setting an agent up to teaching it how this space is worked on: Server → Skills. */
const AgentSkillsLink = ({ onOpened }: AgentSkillsLinkProps) => {
  const { openPanel } = use(SidebarPanelContext);
  const handleClick = useCallback(() => {
    openPanel('server', { section: 'skills' });
    onOpened();
  }, [onOpened, openPanel]);

  return (
    <button
      type="button"
      className="border-ui-line hover:bg-ui-hover focus-visible:outline-primary-500 flex w-full cursor-pointer items-center gap-3 border-t px-4 py-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2"
      onClick={handleClick}
    >
      <i className="fa-solid fa-graduation-cap text-ui-fg-subtle text-xs" aria-hidden />
      <span className="flex min-w-0 grow flex-col">
        <span className="text-ui-fg text-xs font-medium">Teach it how you work</span>
        <span className="text-ui-fg-subtle text-[11px]">Skills and notes that every agent on this space follows</span>
      </span>
      <i className="fa-solid fa-chevron-right text-ui-fg-subtle text-[10px]" aria-hidden />
    </button>
  );
};

export default AgentSkillsLink;
