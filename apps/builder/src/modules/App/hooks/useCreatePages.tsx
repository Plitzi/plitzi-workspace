import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { use, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { documentIds, slugifyElementId, uniqueElementId } from '@plitzi/sdk-schema';
import { ComponentContext } from '@plitzi/sdk-shared/elements';
import { useBuilderStore, useBuilderStoreGetter } from '@plitzi/sdk-shared/store';
import { whenHolds } from '@pmodules/Sketches/helpers/wait';

import { nameOf } from '../components/AppDirectory/sites';
import atPlace from '../helpers/atPlace';
import LayoutForm from '../models/LayoutForm';
import PageFolderForm, { pageFolderOf } from '../models/PageFolderForm';
import PageForm from '../models/PageForm';
import { siteOf } from '../models/SiteField';

import type { LayoutFormValues } from '../models/LayoutForm';
import type { PageFolderFormValues } from '../models/PageFolderForm';
import type { PageFormValues } from '../models/PageForm';
import type { PageTenant } from '@plitzi/sdk-shared/tenants';

/** Where something is made: the site it is for — a section of the Pages panel or its map — and the folder it goes in. */
export type MadeIn = { tenant?: PageTenant | undefined; folder?: string };

/**
 * Making a page, a layout or a folder, the same from the Pages panel's header, a section of it and the map of pages:
 * each asked for in its form, the site it is made for chosen there — set to the section it was made from — and
 * written only when it is one (`''` is both, and never sent).
 */
const useCreatePages = () => {
  const { showModal } = useModal();
  const { eventBridge } = use(EventBridgeContext);
  const navigate = useNavigate();
  const { componentDefinitions } = use(ComponentContext);
  const getSchema = useBuilderStoreGetter('schema');
  const [[pageFolders, tenants]] = useBuilderStore(['schema.pageFolders', 'schema.settings.tenants']);
  const servesBusinesses = tenants !== undefined;

  const addPage = useCallback(
    async ({ tenant, folder = '' }: MadeIn = {}) => {
      const { flat, pages: pageIds } = getSchema();
      const pages = pageIds.map(id => ({ id, name: nameOf(flat[id]) }));
      const response = await showModal<PageFormValues>(
        <Modal.Header>
          <h4>New page</h4>
        </Modal.Header>,
        ({ onSubmit, onClose }) => (
          <Modal.Body>
            <PageForm
              pageFolder={folder}
              pageFolders={pageFolders}
              pages={pages}
              servesBusinesses={servesBusinesses}
              {...(tenant ? { tenant } : {})}
              onSubmit={onSubmit}
              onClose={onClose}
            />
          </Modal.Body>
        )
      );

      if (response) {
        const { tenant: site, from, ...page } = response;
        const taken = documentIds(getSchema());
        const id = uniqueElementId(slugifyElementId(page.name.toLowerCase()) || 'page', candidate =>
          taken.has(candidate)
        );
        await eventBridge.emit('main', 'schemaAddPage', { ...page, id, ...siteOf(site), ...(from ? { from } : {}) });
        // Opened as soon as it is in the space: what is made next goes on it. Asked by its own name, since the next page
        // to arrive may be another person's; refused, it never is, and that was said.
        if (await whenHolds(() => getSchema().pages.includes(id))) {
          void navigate(atPlace(`/${id}`));
        }
      }
    },
    [showModal, eventBridge, getSchema, navigate, pageFolders, servesBusinesses]
  );

  const addLayout = useCallback(
    async ({ tenant, folder = '' }: MadeIn = {}) => {
      const response = await showModal<LayoutFormValues>(
        <Modal.Header>
          <h4>New layout</h4>
        </Modal.Header>,
        ({ onSubmit, onClose }) => (
          <Modal.Body>
            <LayoutForm
              pageFolder={folder}
              pageFolders={pageFolders}
              servesBusinesses={servesBusinesses}
              {...(tenant ? { tenant } : {})}
              onSubmit={onSubmit}
              onClose={onClose}
            />
          </Modal.Body>
        )
      );

      if (response) {
        const { name, pageFolder, tenant: site } = response;
        const { definition, attributes } = componentDefinitions.current.layoutContainer;
        // Named after what the author called it, so the layout a page points at reads as that layout — free in every
        // tree, since a component's elements share the namespace.
        const taken = documentIds(getSchema());
        const id = uniqueElementId(slugifyElementId(name) || 'layout', candidate => taken.has(candidate));
        const element = {
          id,
          attributes: { ...attributes, folder: pageFolder, ...siteOf(site) },
          definition: { ...definition, rootId: id, parentId: null, label: name }
        };
        void eventBridge.emit('main', 'schemaAddElement', '', element, 'custom');
      }
    },
    [showModal, pageFolders, servesBusinesses, componentDefinitions, getSchema, eventBridge]
  );

  const addFolder = useCallback(
    async ({ tenant, folder = '' }: MadeIn = {}) => {
      const response = await showModal<PageFolderFormValues>(
        <Modal.Header>
          <h4>New folder</h4>
        </Modal.Header>,
        ({ onSubmit, onClose }) => (
          <Modal.Body>
            <PageFolderForm
              parentId={folder}
              pageFolders={pageFolders}
              servesBusinesses={servesBusinesses}
              {...(tenant ? { tenant } : {})}
              onSubmit={onSubmit}
              onClose={onClose}
            />
          </Modal.Body>
        ),
        undefined,
        { size: 'sm' }
      );

      if (response) {
        const { id: _none, ...made } = pageFolderOf('', response);
        void eventBridge.emit('main', 'schemaAddPageFolder', made);
      }
    },
    [showModal, pageFolders, servesBusinesses, eventBridge]
  );

  return { servesBusinesses, addPage, addLayout, addFolder };
};

export default useCreatePages;
