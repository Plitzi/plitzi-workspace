import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { useToast } from '@plitzi/plitzi-ui/Toast';
import { use, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { isNotFoundPage, notFoundPageIn } from '@plitzi/sdk-shared/navigation';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import SitemapDiagram from '@pmodules/App/components/SitemapDiagram';
import PageFolderForm, { pageFolderOf } from '@pmodules/App/models/PageFolderForm';
import PageForm from '@pmodules/App/models/PageForm';

import { foldersOfSite, inSite, SITE_TENANT } from '../../components/AppDirectory/sites';
import usePagesSite from '../../hooks/usePagesSite';
import useSitemapOpen from '../../hooks/useSitemapOpen';

import type { SitemapEntry } from '@pmodules/App/components/SitemapDiagram';
import type { PageFolderFormValues } from '@pmodules/App/models/PageFolderForm';
import type { PageFormValues } from '@pmodules/App/models/PageForm';

const ContainerSitemap = () => {
  const { showModal } = useModal();
  const { addToast } = useToast();
  const { eventBridge } = use(EventBridgeContext);
  const [[allFolders, pageDefinitions, flat, currentPageId]] = useBuilderStore([
    'schema.pageFolders',
    'pageDefinitions',
    'schema.flat',
    'navigation.currentPageId'
  ]);
  // The site the Pages panel looks at, in a space that serves businesses: its pages and folders, the map's too.
  const [site] = usePagesSite();
  const pages = useMemo(
    () => Object.values(pageDefinitions).filter(page => !site || inSite(page, allFolders, site)),
    [pageDefinitions, allFolders, site]
  );
  const pageFolders = useMemo(
    () => (site ? foldersOfSite(allFolders, Object.values(pageDefinitions), site) : allFolders),
    [allFolders, pageDefinitions, site]
  );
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

  const handleAddNode = useCallback(
    async (nodeType: 'page' | 'folder', folderId = '') => {
      if (nodeType === 'page') {
        const response = await showModal<PageFormValues>(
          <Modal.Header>
            <h4>New page</h4>
          </Modal.Header>,
          ({ onSubmit, onClose }) => (
            <Modal.Body>
              <PageForm pageFolder={folderId} pageFolders={pageFolders} onSubmit={onSubmit} onClose={onClose} />
            </Modal.Body>
          )
        );

        if (response) {
          void eventBridge.emit('main', 'schemaAddPage', {
            ...response,
            ...(site ? { tenant: SITE_TENANT[site] } : {})
          });
        }
      } else {
        const response = await showModal<PageFolderFormValues>(
          <Modal.Header>
            <h4>New folder</h4>
          </Modal.Header>,
          ({ onSubmit, onClose }) => (
            <Modal.Body>
              <PageFolderForm
                pageFolders={pageFolders}
                onSubmit={onSubmit}
                onClose={onClose}
                servesBusinesses={site !== undefined}
                {...(site ? { tenant: SITE_TENANT[site] } : {})}
              />
            </Modal.Body>
          )
        );

        if (response) {
          const { id: _none, ...folder } = pageFolderOf('', response);
          void eventBridge.emit('main', 'schemaAddPageFolder', folder);
        }
      }
    },
    [eventBridge, pageFolders, showModal, site]
  );

  // A page lives in a folder by its `folder` attribute, a folder in another by its `parentId`; the top level is ''.
  const handleMove = useCallback(
    (entry: SitemapEntry, folderId: string | null) => {
      const into = folderId ?? '';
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
          void eventBridge.emit('main', 'schemaUpdateElement', {
            ...page,
            attributes: { ...page.attributes, folder: into }
          });
        }

        return;
      }

      const folder = allFolders.find(candidate => candidate.id === entry.id);
      if (folder) {
        void eventBridge.emit('main', 'schemaUpdatePageFolder', { ...folder, parentId: into });
      }
    },
    [eventBridge, pageDefinitions, allFolders, flat, addToast]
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
