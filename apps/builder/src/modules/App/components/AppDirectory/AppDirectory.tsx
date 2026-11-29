import Flex from '@plitzi/plitzi-ui/Flex';
import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { useCallback, useMemo } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import TenantPicker from '@pmodules/Tenants/components/TenantPicker';

import Directory from './Directory';
import DirectoryHeader from './DirectoryHeader';
import { elementSection, folderSection, PAGES_SECTIONS, SECTION_TENANT } from './sites';
import useCreatePages from '../../hooks/useCreatePages';

import type { PagesSection } from './sites';

/** A section's root is kept open or closed apart from the others, under a key no folder has. */
const sectionKey = (section: PagesSection) => `section:${section}`;

const AppDirectory = () => {
  const [[flat, pageFolders, currentPageId, tenants]] = useBuilderStore([
    'schema.flat',
    'schema.pageFolders',
    'navigation.currentPageId',
    'schema.settings.tenants'
  ]);
  const { webId } = useBuilderNetwork();
  const { addPage } = useCreatePages();
  // Which folders are open, the way the style inspector keeps its sections: one record, every folder closed until it is
  // opened — but the roots, which hold every page, open until they are closed. Keyed by space too, since two spaces can
  // have a folder of one id.
  const [collapsedCache, setCollapsedCache] = useStorage<Record<string, boolean | undefined>>(
    'builder-state.pageFolders.collapsedCache',
    {}
  );
  const keyOf = useCallback((folderId: string) => `${String(webId)}:${folderId || 'root'}`, [webId]);
  const isCollapsed = useCallback(
    (folderId: string) => collapsedCache[keyOf(folderId)] ?? !(folderId === '' || folderId.startsWith('section:')),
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

  /**
   * A space serving businesses is two sites at its addresses, and the panel lists them one under the other: the space's
   * own pages first, as any space's, then a business's, then what both share — each with its folders and layouts, a
   * folder's tree whole where its top folder is.
   */
  const sections = useMemo(() => {
    if (tenants === undefined) {
      return undefined;
    }

    return PAGES_SECTIONS.map(section => ({
      ...section,
      elements: elements.filter(element => elementSection(element, pageFolders) === section.id),
      folders: pageFolders.filter(folder => folderSection(folder.id, pageFolders) === section.id)
    })).filter(section => section.id !== 'shared' || section.elements.length > 0 || section.folders.length > 0);
  }, [tenants, elements, pageFolders]);

  return (
    <Flex direction="column" gap={3} className="w-full p-2">
      <DirectoryHeader />
      {sections ? (
        sections.map((section, index) => (
          // Each site apart from the one above it by a line: one list, three sites.
          <div key={section.id} className={index > 0 ? 'border-ui-line border-t pt-3' : undefined}>
            <Directory
              id=""
              name={section.label}
              slug=""
              parentId=""
              currentPageId={currentPageId}
              pageFolders={section.folders}
              allFolders={pageFolders}
              elements={section.elements}
              isRootFolder
              section={section.id}
              collapseId={sectionKey(section.id)}
              isCollapsed={isCollapsed}
              onCollapse={handleCollapse}
              onAdd={() => void addPage({ tenant: SECTION_TENANT[section.id] })}
              hint={section.says}
              // The business its pages are drawn as on the canvas, where they are listed.
              {...(section.id === 'businesses' ? { prepend: <TenantPicker compact /> } : {})}
            />
          </div>
        ))
      ) : (
        <Directory
          id=""
          name="Main Folder"
          slug=""
          parentId=""
          currentPageId={currentPageId}
          pageFolders={pageFolders}
          elements={elements}
          isRootFolder
          isCollapsed={isCollapsed}
          onCollapse={handleCollapse}
        />
      )}
    </Flex>
  );
};

export default AppDirectory;
