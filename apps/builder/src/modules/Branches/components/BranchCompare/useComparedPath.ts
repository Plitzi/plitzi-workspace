import { getPageFullPath } from '@plitzi/sdk-navigation';
import { useBuilderStore } from '@plitzi/sdk-shared/store';

import { comparedPath } from './compare';

/** The page a comparison opens on: the one open in the canvas — the home for one with parameters to fill. */
const useComparedPath = (): string => {
  const [[pageDefinitions, pageFolders, currentPageId]] = useBuilderStore([
    'pageDefinitions',
    'schema.pageFolders',
    'navigation.currentPageId'
  ]);

  return comparedPath(getPageFullPath(pageDefinitions, pageFolders, currentPageId, true));
};

export default useComparedPath;
