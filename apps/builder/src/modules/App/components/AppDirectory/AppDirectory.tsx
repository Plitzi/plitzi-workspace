import Flex from '@plitzi/plitzi-ui/Flex';
import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import Input from '@plitzi/plitzi-ui/Input';
import { useCallback, useMemo, useState } from 'react';

import { redirectsByPage } from '@plitzi/sdk-shared/navigation';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useSpaceIssues from '@pmodules/Space/hooks/useSpaceIssues';
import TenantPicker from '@pmodules/Tenants/components/TenantPicker';

import Directory from './Directory';
import DirectoryHeader from './DirectoryHeader';
import { issuesByPage, PageIssuesContext } from './pageIssues';
import { PageRedirectsContext } from './pageRedirects';
import { elementSection, findInPages, folderSection, PAGES_SECTIONS, SECTION_TENANT } from './sites';
import useCreatePages from '../../hooks/useCreatePages';

import type { PagesSection } from './sites';
import type { KeyboardEvent } from 'react';

/** A section's root is kept open or closed apart from the others, under a key no folder has. */
const sectionKey = (section: PagesSection) => `section:${section}`;

const AppDirectory = () => {
  const [[flat, pages, redirects, pageFolders, currentPageId, tenants]] = useBuilderStore([
    'schema.flat',
    'schema.pages',
    'schema.settings.redirects',
    'schema.pageFolders',
    'navigation.currentPageId',
    'schema.settings.tenants'
  ]);
  const { webId } = useBuilderNetwork();
  const { addPage, addFolder, addLayout } = useCreatePages();
  // What the linter says of each page, beside its row: a page warned of looks unlike the rest of the list.
  const { issues } = useSpaceIssues();
  const pageIssues = useMemo(() => issuesByPage(issues, flat), [issues, flat]);
  // The old addresses that lead to each page, said on its row.
  const pageRedirects = useMemo(
    () => redirectsByPage({ flat, pages, pageFolders, settings: { redirects } }),
    [flat, pages, pageFolders, redirects]
  );
  // What the panel is narrowed to: the pages and layouts whose name or address holds it, in their folders, opened.
  const [query, setQuery] = useState('');
  // Which folders are open, the way the style inspector keeps its sections: one record, every folder closed until it is
  // opened — but the roots, which hold every page, open until they are closed. Keyed by space too, since two spaces can
  // have a folder of one id.
  const [collapsedCache, setCollapsedCache] = useStorage<Record<string, boolean | undefined>>(
    'builder-state.pageFolders.collapsedCache',
    {}
  );
  const keyOf = useCallback((folderId: string) => `${String(webId)}:${folderId || 'root'}`, [webId]);
  const handleFindKey = useCallback((e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setQuery('');
    }
  }, []);
  const finding = query.trim() !== '';
  const isCollapsed = useCallback(
    (folderId: string) =>
      !finding && (collapsedCache[keyOf(folderId)] ?? !(folderId === '' || folderId.startsWith('section:'))),
    [collapsedCache, keyOf, finding]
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

  const found = useMemo(() => findInPages(elements, pageFolders, query), [elements, pageFolders, query]);
  const listedElements = found ? found.elements : elements;
  const listedFolders = useMemo(
    () => (found ? pageFolders.filter(folder => found.folders.has(folder.id)) : pageFolders),
    [found, pageFolders]
  );

  /**
   * A space serving tenants is two sites at its addresses, and the panel lists them one under the other: the space's
   * own pages first, as any space's, then a tenant's, then what both share — each with its folders and layouts, a
   * folder's tree whole where its top folder is.
   */
  const sections = useMemo(() => {
    if (tenants === undefined) {
      return undefined;
    }

    return PAGES_SECTIONS.map(section => ({
      ...section,
      elements: listedElements.filter(element => elementSection(element, pageFolders) === section.id),
      folders: listedFolders.filter(folder => folderSection(folder.id, pageFolders) === section.id)
    })).filter(
      // What both share is listed when there is any; while finding, only a section that holds a match.
      section => (!finding && section.id !== 'shared') || section.elements.length > 0 || section.folders.length > 0
    );
  }, [tenants, listedElements, listedFolders, pageFolders, finding]);

  return (
    <PageRedirectsContext value={pageRedirects}>
      <PageIssuesContext value={pageIssues}>
        <Flex direction="column" gap={2} className="w-full p-3">
          <DirectoryHeader>
            <Input
              size="sm"
              placeholder="Find a page"
              value={query}
              onChange={setQuery}
              aria-label="Find a page"
              title="Press Escape to clear it"
              onKeyDown={handleFindKey}
            >
              <Input.Icon icon="fa-solid fa-magnifying-glass" />
            </Input>
          </DirectoryHeader>
          {finding && listedElements.length === 0 && listedFolders.length === 0 && (
            <span className="text-ui-fg-muted text-xs">No name or address matches “{query.trim()}”.</span>
          )}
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
                  onAdd={kind => {
                    const madeIn = { tenant: SECTION_TENANT[section.id] };
                    void (kind === 'page'
                      ? addPage(madeIn)
                      : kind === 'folder'
                        ? addFolder(madeIn)
                        : addLayout(madeIn));
                  }}
                  hint={section.says}
                  // The tenant its pages are drawn as on the canvas, where they are listed.
                  {...(section.id === 'tenants' ? { prepend: <TenantPicker compact /> } : {})}
                />
              </div>
            ))
          ) : (
            <Directory
              id=""
              name="Main folder"
              slug=""
              parentId=""
              currentPageId={currentPageId}
              pageFolders={listedFolders}
              elements={listedElements}
              isRootFolder
              isCollapsed={isCollapsed}
              onCollapse={handleCollapse}
            />
          )}
        </Flex>
      </PageIssuesContext>
    </PageRedirectsContext>
  );
};

export default AppDirectory;
