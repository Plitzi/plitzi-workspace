import { get } from '@plitzi/plitzi-ui/helpers';
import { useCallback, memo, use } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';

const PageHeader = () => {
  const [[pageDefinitions, currentPageId]] = useBuilderStore(['pageDefinitions', 'navigation.currentPageId']);
  const { openPanel } = use(SidebarPanelContext);

  // The pages, opened as the sidebar opens any panel: written into the kept list instead, the panel never followed it.
  const handleClick = useCallback(() => openPanel('pages'), [openPanel]);

  const pageLabel = get(pageDefinitions, `${currentPageId}.attributes.name`, '') as string;
  const isHome = get(pageDefinitions, `${currentPageId}.attributes.default`, false) as boolean;

  return (
    <button
      type="button"
      className="focus-visible:ring-primary-500 flex h-8 w-31.5 min-w-16 shrink cursor-pointer items-center gap-1 rounded-md text-left text-xs outline-none select-none focus-visible:ring-2"
      title={`${pageLabel}. Open the Pages panel`}
      onClick={handleClick}
    >
      {!isHome && <i className="fa-solid fa-file" />}
      {isHome && <i className="fas fa-home" />}
      <span className="truncate font-bold">{pageLabel}</span>
    </button>
  );
};

export default memo(PageHeader);
