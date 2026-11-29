import { use, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import SitemapDiagram from '@pmodules/App/components/SitemapDiagram';

import { PAGES_SECTIONS, SECTION_TENANT } from '../../components/AppDirectory/sites';
import useCreatePages from '../../hooks/useCreatePages';
import useMovePages from '../../hooks/useMovePages';
import useSitemapOpen from '../../hooks/useSitemapOpen';

import type { PagesSection } from '../../components/AppDirectory/sites';
import type { SitemapEntry } from '@pmodules/App/components/SitemapDiagram';

/** The site a map's group stands for, by its id (`site:<section>`): none for a folder of the space. */
const siteOfEntry = (id: string | null): PagesSection | undefined => {
  const section = id?.startsWith('site:') ? id.slice('site:'.length) : undefined;

  return PAGES_SECTIONS.find(candidate => candidate.id === section)?.id;
};

const ContainerSitemap = () => {
  const { eventBridge } = use(EventBridgeContext);
  const [[pageFolders, pageDefinitions, flat, currentPageId, tenants]] = useBuilderStore([
    'schema.pageFolders',
    'pageDefinitions',
    'schema.flat',
    'navigation.currentPageId',
    'schema.settings.tenants'
  ]);
  const { addPage, addFolder } = useCreatePages();
  const { moveElement, moveFolder } = useMovePages();
  const pages = useMemo(() => Object.values(pageDefinitions), [pageDefinitions]);
  const layouts = useMemo(
    () =>
      Object.fromEntries(
        Object.values(flat)
          .filter(element => element.definition.type === 'layoutContainer')
          .map(layout => [layout.id, layout.definition.label || layout.id])
      ),
    [flat]
  );
  const [, setSitemapOpen] = useSitemapOpen();
  const navigate = useNavigate();

  const handleClose = useCallback(() => setSitemapOpen(false), [setSitemapOpen]);

  // A page is a route in this editor: opening one is going to it, and the canvas comes back to show it.
  const handleOpen = useCallback(
    (pageId: string) => {
      void navigate(`/${pageId}`);
      setSitemapOpen(false);
    },
    [navigate, setSitemapOpen]
  );

  // Made in a site's group, it is of that site; in a folder, of the folder's; from the toolbar, of the space's own.
  const handleAddNode = useCallback(
    (nodeType: 'page' | 'folder', folderId = '') => {
      const site = siteOfEntry(folderId);
      const madeIn =
        site !== undefined
          ? { tenant: SECTION_TENANT[site] }
          : { folder: folderId, ...(tenants !== undefined && !folderId ? { tenant: 'none' as const } : {}) };
      void (nodeType === 'page' ? addPage(madeIn) : addFolder(madeIn));
    },
    [addPage, addFolder, tenants]
  );

  // Dropped on a site's group, it goes to the top level and is of that site; on a folder, into it.
  const handleMove = useCallback(
    (entry: SitemapEntry, folderId: string | null) => {
      const site = siteOfEntry(folderId);
      const to = site !== undefined ? { site } : { folder: folderId ?? '' };
      if (entry.type === 'page') {
        moveElement(entry.id, to);
      } else {
        moveFolder(entry.id, to);
      }
    },
    [moveElement, moveFolder]
  );

  const handleRemove = useCallback(
    (entry: SitemapEntry) => {
      if (entry.type === 'page') {
        void eventBridge.emit('main', 'schemaRemovePage', entry.id);
      } else {
        void eventBridge.emit('main', 'schemaRemovePageFolder', entry.id);
      }
    },
    [eventBridge]
  );

  return (
    <div className="flex min-h-0 grow basis-0 flex-col">
      <SitemapDiagram
        pages={pages}
        pageFolders={pageFolders}
        bySite={tenants !== undefined}
        layouts={layouts}
        currentPageId={currentPageId}
        onOpen={handleOpen}
        onAddNode={handleAddNode}
        onMove={handleMove}
        onRemove={handleRemove}
        onClose={handleClose}
      />
    </div>
  );
};

export default ContainerSitemap;
