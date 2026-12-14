import { get } from '@plitzi/plitzi-ui/helpers';
import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { useCallback, memo } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { POPUPS_ACTIVE_LEFT_KEY } from '@pmodules/App/helpers/activeView';

const PageHeader = () => {
  const [[pageDefinitions, currentPageId]] = useBuilderStore(['pageDefinitions', 'navigation.currentPageId']);
  const [, setPopupsActiveLeft] = useStorage<string[]>(POPUPS_ACTIVE_LEFT_KEY, []);

  const handleClick = useCallback(() => {
    setPopupsActiveLeft(state => (!state.includes('pages') ? [...state, 'pages'] : state.filter(p => p !== 'pages')));
  }, [setPopupsActiveLeft]);

  const pageLabel = get(pageDefinitions, `${currentPageId}.attributes.name`, '') as string;
  const isHome = get(pageDefinitions, `${currentPageId}.attributes.default`, false) as boolean;

  return (
    <div
      className="flex w-31.5 min-w-16 shrink cursor-pointer items-center gap-1 text-xs select-none"
      title={pageLabel}
      onClick={handleClick}
    >
      {!isHome && <i className="fa-solid fa-file" />}
      {isHome && <i className="fas fa-home" />}
      <span className="truncate font-bold">{pageLabel}</span>
    </div>
  );
};

export default memo(PageHeader);
