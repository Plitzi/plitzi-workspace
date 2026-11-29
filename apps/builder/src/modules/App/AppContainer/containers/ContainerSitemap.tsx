import { useToast } from '@plitzi/plitzi-ui/Toast';
import { use, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { isNotFoundPage, notFoundPageIn } from '@plitzi/sdk-shared/navigation';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import SitemapDiagram from '@pmodules/App/components/SitemapDiagram';

import { PAGES_SECTIONS, SECTION_TENANT } from '../../components/AppDirectory/sites';
import useCreatePages from '../../hooks/useCreatePages';
import useSitemapOpen from '../../hooks/useSitemapOpen';

import type { PagesSection } from '../../components/AppDirectory/sites';
import type { PageTenant } from '@plitzi/sdk-shared/tenants';
import type { SitemapEntry } from '@pmodules/App/components/SitemapDiagram';

/** The site a map's group stands for, by its id (`site:<section>`): none for a folder of the space. */
const siteOfEntry = (id: string | null): PagesSection | undefined => {
  const section = id?.startsWith('site:') ? id.slice('site:'.length) : undefined;

  return PAGES_SECTIONS.find(candidate => candidate.id === section)?.id;
};

/** Attributes with their site said — or none, for what both share. */
const withTenant = <T extends Record<string, unknown>>(attributes: T, tenant: PageTenant | undefined) => {
  const { tenant: _left, ...rest } = attributes;

  return tenant ? { ...rest, tenant } : rest;
};

const ContainerSitemap = () => {
  const { addToast } = useToast();
  const { eventBridge } = use(EventBridgeContext);
  const [[pageFolders, pageDefinitions, flat, currentPageId, tenants]] = useBuilderStore([
    'schema.pageFolders',
    'pageDefinitions',
    'schema.flat',
    'navigation.currentPageId',
    'schema.settings.tenants'
  ]);
  const { addPage, addFolder } = useCreatePages();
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

  /**
   * A page lives in a folder by its `folder` attribute, a folder in another by its `parentId`; the top level is ''.
   * Dropped on a site's group, it goes to the top level and is of that site from then on.
   */
  const handleMove = useCallback(
    (entry: SitemapEntry, folderId: string | null) => {
      const site = siteOfEntry(folderId);
      const into = site !== undefined ? '' : (folderId ?? '');
      if (entry.type === 'page') {
        const page = Object.hasOwn(pageDefinitions, entry.id) ? pageDefinitions[entry.id] : undefined;
        // A 404 page into a folder that has its own: two in one place, and the router would pick one.
        const already =
          page && isNotFoundPage(page.attributes)
            ? notFoundPageIn({ flat, pages: Object.keys(pageDefinitions) }, into, page.id)
            : undefined;
        if (already !== undefined) {
          const name = Object.hasOwn(flat, already) ? flat[already].attributes.name : undefined;
          addToast(
            `That folder already has its 404 page${typeof name === 'string' ? ` ("${name}")` : ''}: one per folder. Give one of them another slug first, or use "Use as 404 page" on it`,
            { appeareance: 'warning', autoDismiss: true, placement: 'top-right' }
          );

          return;
        }

        if (page) {
          const attributes = { ...page.attributes, folder: into };
          void eventBridge.emit('main', 'schemaUpdateElement', {
            ...page,
            attributes: site !== undefined ? withTenant(attributes, SECTION_TENANT[site]) : attributes
          });
        }

        return;
      }

      const folder = pageFolders.find(candidate => candidate.id === entry.id);
      if (folder) {
        const { parentId: _left, ...rest } = folder;
        const moved = into ? { ...rest, parentId: into } : rest;
        void eventBridge.emit(
          'main',
          'schemaUpdatePageFolder',
          site !== undefined ? withTenant(moved, SECTION_TENANT[site]) : moved
        );
      }
    },
    [eventBridge, pageDefinitions, pageFolders, flat, addToast]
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
