import Flex from '@plitzi/plitzi-ui/Flex';
import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { useCallback, useMemo } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import ViewTabs from '@pmodules/App/components/ViewTabs';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import TenantPicker from '@pmodules/Tenants/components/TenantPicker';

import Directory from './Directory';
import DirectoryHeader from './DirectoryHeader';
import { foldersOfSite, inSite, PAGES_SITES } from './sites';
import usePagesSite from '../../hooks/usePagesSite';

const AppDirectory = () => {
  const [[flat, pageFolders, currentPageId]] = useBuilderStore([
    'schema.flat',
    'schema.pageFolders',
    'navigation.currentPageId'
  ]);
  const { webId } = useBuilderNetwork();
  /**
   * A space serving businesses is two sites at its addresses — its own, and each business's — and the panel shows one at
   * a time: its pages, its folders, what is made here made for it. A page or folder served at both is in both. The
   * canvas draws the site looked at: a business's tried as one of the draft's (`TenantPicker`, the first until another
   * is picked), the space's own with none.
   */
  const [site, handleSite] = usePagesSite();
  // Which folders are open, the way the style inspector keeps its sections: one record, every folder closed until it is
  // opened — but the root, which holds every page, open until it is closed. Keyed by space too, since two spaces can have
  // a folder of one id.
  const [collapsedCache, setCollapsedCache] = useStorage<Record<string, boolean | undefined>>(
    'builder-state.pageFolders.collapsedCache',
    {}
  );
  const keyOf = useCallback((folderId: string) => `${String(webId)}:${folderId || 'root'}`, [webId]);
  const isCollapsed = useCallback(
    (folderId: string) => collapsedCache[keyOf(folderId)] ?? folderId !== '',
    [collapsedCache, keyOf]
  );
  const handleCollapse = useCallback(
    (folderId: string, collapsed: boolean) => setCollapsedCache(state => ({ ...state, [keyOf(folderId)]: collapsed })),
    [setCollapsedCache, keyOf]
  );
  const elements = useMemo(
    () =>
      Object.values(flat)
        .filter(element => {
          const { definition } = element;

          return definition.type === 'page' || definition.type === 'layoutContainer';
        })
        .sort(({ definition: defA, attributes: attrsA }, { definition: defB, attributes: attrsB }) => {
          const { type: typeA, label: labelA } = defA;
          const { type: typeB, label: labelB } = defB;

          // Layouts after Pages
          if (typeA !== typeB) {
            return typeA === 'layoutContainer' ? 1 : -1;
          }

          // Same time, default first
          if (attrsA.default && !attrsB.default) {
            return -1;
          }

          if (!attrsA.default && attrsB.default) {
            return 1;
          }

          // Alphabetic sort
          return (labelA || '').localeCompare(labelB || '');
        }),
    [flat]
  );
  const shownElements = useMemo(
    () => (site ? elements.filter(element => inSite(element, pageFolders, site)) : elements),
    [elements, pageFolders, site]
  );
  const shownFolders = useMemo(
    () => (site ? foldersOfSite(pageFolders, elements, site) : pageFolders),
    [pageFolders, elements, site]
  );

  return (
    <Flex direction="column" gap={3} className="w-full p-2">
      {site && <ViewTabs tabs={PAGES_SITES} selected={site} onSelect={handleSite} size="sm" />}
      {site === 'businesses' && <TenantPicker required />}
      <DirectoryHeader pageFolders={shownFolders} site={site} />
      <Directory
        id=""
        name={site ? 'Pages' : 'Main Folder'}
        slug=""
        parentId=""
        currentPageId={currentPageId}
        pageFolders={shownFolders}
        allFolders={pageFolders}
        elements={shownElements}
        isRootFolder
        isCollapsed={isCollapsed}
        onCollapse={handleCollapse}
        {...(site ? { site } : {})}
      />
    </Flex>
  );
};

export default AppDirectory;
