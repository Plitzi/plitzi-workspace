import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { usePopup } from '@plitzi/plitzi-ui/Popup';
import { use, useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { spaceMapOf } from '@plitzi/sdk-authoring';
import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import ActionsContext from '@pmodules/Actions/ActionsContext';
import Notice from '@pmodules/App/components/Notice';
import SpaceMap, { RESOURCE_SECTIONS } from '@pmodules/App/components/SpaceMap';

import { PAGES_SECTIONS, SECTION_TENANT } from '../../components/AppDirectory/sites';
import atPlace from '../../helpers/atPlace';
import useCreatePages from '../../hooks/useCreatePages';
import useMovePages from '../../hooks/useMovePages';
import { SERVER_SECTION_KEY } from '../../hooks/useOpenSettings';

import type { PagesSection } from '../../components/AppDirectory/sites';
import type { MapResourceEntry, SitemapEntry } from '@pmodules/App/components/SpaceMap';

/** The site a map's group stands for, by its id (`site:<section>`): none for a folder of the space. */
const siteOfEntry = (id: string | null): PagesSection | undefined => {
  const section = id?.startsWith('site:') ? id.slice('site:'.length) : undefined;

  return PAGES_SECTIONS.find(candidate => candidate.id === section)?.id;
};

/**
 * The space's map, an entry of the sidebar of its own: its pages, the actions they run and the ones that run alone, the
 * ways between pages and what the actions reach — read off the document and the actions the builder holds, a step behind
 * an edit so typing is never held up by it. A page opens in the canvas, an action in its editor.
 */
const ContainerMap = () => {
  const { eventBridge } = use(EventBridgeContext);
  const { actions, isReady, error } = use(ActionsContext);
  const { popupManager } = usePopup('left');
  const [[pageFolders, pageDefinitions, flat, pageIds, components, currentPageId, tenants]] = useBuilderStore([
    'schema.pageFolders',
    'pageDefinitions',
    'schema.flat',
    'schema.pages',
    'schema.components',
    'navigation.currentPageId',
    'schema.settings.tenants'
  ]);
  const [, setServerSection] = useStorage<string>(SERVER_SECTION_KEY, '');
  const [, setEditingAction] = useStorage<string>('builder-state.actions.editing', '');
  const { addPage, addFolder } = useCreatePages();
  const { moveElement, moveFolder } = useMovePages();
  const navigate = useNavigate();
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
  const source = useMemo(
    () => ({
      schema: { flat, pages: pageIds, pageFolders, components, settings: { tenants } },
      actions: Object.values(actions)
    }),
    [actions, components, flat, pageFolders, pageIds, tenants]
  );
  const deferred = useDeferredValue(source);
  const map = useMemo(() => (error ? undefined : spaceMapOf(deferred)), [deferred, error]);

  // The entry of the sidebar the map is left for — or the canvas, with the Pages panel beside it. Left for after the
  // commit that asked: what `useStorage` keeps for the next view (the action to open) is written in that commit's
  // effects, and leaving in the same event unmounted the map before they ran — the editor opened on the list.
  const [leaving, leaveFor] = useState<string>();

  useEffect(() => {
    if (leaving) {
      popupManager.setActiveMany([leaving], 'left');
    }
  }, [leaving, popupManager]);

  // A page is a route in this editor: opening one is going to it, and the canvas comes back to show it.
  const handleOpen = useCallback(
    (pageId: string) => {
      void navigate(atPlace(`/${pageId}`));
      leaveFor('pages');
    },
    [leaveFor, navigate]
  );

  const handleOpenAction = useCallback(
    (identifier: string) => {
      setServerSection('actions');
      setEditingAction(identifier);
      leaveFor('server');
    },
    [leaveFor, setEditingAction, setServerSection]
  );

  const handleOpenResource = useCallback(
    (entry: MapResourceEntry) => {
      const section = RESOURCE_SECTIONS[entry.resource.kind];
      if (section) {
        setServerSection(section);
        leaveFor('server');
      }
    },
    [leaveFor, setServerSection]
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

  // Drawn once the actions are read: framed first with the pages alone, the map opened on a corner of itself.
  if (!isReady) {
    return (
      <div className="text-ui-fg-muted flex min-h-0 grow basis-0 items-center justify-center text-sm">
        Loading the space’s actions…
      </div>
    );
  }

  return (
    <div className="relative flex min-h-0 grow basis-0 flex-col">
      {error && (
        <div className="absolute bottom-3 left-3 z-30 max-w-md">
          <Notice tone="caution">
            <span>
              <b className="font-semibold">Only the pages are shown.</b> The space’s actions could not be loaded:{' '}
              {error}
            </span>
          </Notice>
        </div>
      )}
      <SpaceMap
        pages={pages}
        pageFolders={pageFolders}
        bySite={tenants !== undefined}
        layouts={layouts}
        currentPageId={currentPageId}
        map={map}
        onOpen={handleOpen}
        onOpenAction={handleOpenAction}
        onOpenResource={handleOpenResource}
        onAddNode={handleAddNode}
        onMove={handleMove}
        onRemove={handleRemove}
      />
    </div>
  );
};

export default ContainerMap;
