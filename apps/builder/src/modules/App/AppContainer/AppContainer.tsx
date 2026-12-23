import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { ModalProvider } from '@plitzi/plitzi-ui/Modal';
import { PopupProvider } from '@plitzi/plitzi-ui/Popup';
import { use, useCallback, useState } from 'react';

import { StoreProvider } from '@plitzi/nexus/react';
import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import useSidePanelRoom from '@pmodules/App/hooks/useSidePanelRoom';
import { BRANCHES_PANEL_ID, NotOnBranch } from '@pmodules/Branches';
import { BranchChangesProvider } from '@pmodules/Branches';
import BuilderProvider from '@pmodules/Builder/BuilderProvider';
import BuilderSearch from '@pmodules/Builder/components/BuilderSearch';
import { ELEMENT_TOOLS_PANEL_ID } from '@pmodules/Builder/panel';
import CollaboratorPlacesProvider from '@pmodules/Collaboration/components/CollaboratorPlacesProvider';
import { COMMENTS_PANEL_ID, CommentsProvider } from '@pmodules/Comments';
import { useOpenComponent } from '@pmodules/Components';
import FontPreviews from '@pmodules/Fonts/FontPreviews';
import Handover from '@pmodules/Handover';
import { ACTIVITY_PANEL_ID, ActivityFocusProvider } from '@pmodules/History';
import InboxProvider from '@pmodules/Notifications/InboxProvider';
import { REVIEWS_PANEL_ID, ReviewsProvider, SinceLastLooked } from '@pmodules/Reviews';
import ShortcutsProvider, { ShortcutsHelpProvider } from '@pmodules/Shortcuts';
import Sketches from '@pmodules/Sketches';
import { useSpaceAccess } from '@pmodules/Space/hooks/useSpaceEntitlements';
import { TestStudioProvider } from '@pmodules/Tests';

import AppContext from '../AppContext';
import CanvasControlsProvider from '../CanvasControlsProvider';
import AppHeader from '../components/AppHeader';
import SidebarPanelOpener from '../components/SidebarPanelOpener';
import SidePanel from '../components/SidePanel';
import { PANEL_MIN_WIDTH, RAIL_WIDTH } from '../components/SidePanel/helpers';
import SidebarPanelProvider from '../SidebarPanelProvider';
import ContainerDefault from './containers/ContainerDefault';
import ContainerMap from './containers/ContainerMap';
import ContainerServer from './containers/ContainerServer';
import ContainerSettings from './containers/ContainerSettings';
import ContainerTests from './containers/ContainerTests';
import {
  LAST_PANELS_LEFT_KEY,
  LAST_PANELS_RIGHT_KEY,
  TAB_PANELS_LEFT_KEY,
  TAB_PANELS_RIGHT_KEY
} from '../helpers/activeView';
import { getPopups, isFullViewId } from '../helpers/utils';

import type { FullViewId } from '../helpers/utils';
import type { PopupInstance, PopupPlacement, PopupUpdateState } from '@plitzi/plitzi-ui/Popup';
import type { EventBridgeEvent } from '@plitzi/sdk-shared';
import type { ReactNode } from 'react';

export type AppContainerProps = {
  externalStyle?: string;
};

const LEFT_PANEL_WIDTH = 335;

const fullViewOf = (id: FullViewId, externalStyle: string): ReactNode =>
  id === 'map' ? (
    <ContainerMap />
  ) : id === 'sketches' ? (
    // Drawn where the page's canvas is, its sidebars kept: a sketch is commented on, and its activity read, as a page is.
    <ContainerDefault externalStyle={externalStyle} canvas={<Sketches />} />
  ) : id === 'tests' ? (
    <ContainerTests externalStyle={externalStyle} />
  ) : id === 'server' ? (
    <NotOnBranch what="The server code and the data">
      <ContainerServer />
    </NotOnBranch>
  ) : id === 'handover' ? (
    <div className="bg-ui-panel flex min-h-0 grow basis-0 flex-col">
      <NotOnBranch what="Handing the project over">
        <Handover />
      </NotOnBranch>
    </div>
  ) : (
    <NotOnBranch what="The space's settings">
      <ContainerSettings />
    </NotOnBranch>
  );

/** The sidebar panels a link may open the builder at (`?panel=<id>`). */
// Settings too: the console's Domains links to Settings → Domains (`?panel=settings&section=domains`). Server, for its storage and
// skills.
const LINKABLE_PANELS = [
  ACTIVITY_PANEL_ID,
  COMMENTS_PANEL_ID,
  REVIEWS_PANEL_ID,
  BRANCHES_PANEL_ID,
  'settings',
  'server'
];

const AppContainer = ({ externalStyle = '' }: AppContainerProps) => {
  const { previewMode } = use(AppContext);
  const { eventBridge } = use(EventBridgeContext);
  const [currentPageId] = useBuilderStore('navigation.currentPageId');
  // A component open in the canvas is its root — and the whole builder below is drawn in its scope, so the layers, the
  // element tools and the canvas find its elements by id like a page's. Keyed by the component: a scope applies a new
  // value after the render that hands it over, and the canvas resolves its root DURING that render, so opening one
  // into a scope already mounted drew nothing. A fresh scope holds the component's tree from its first render.
  const { component, scope } = useOpenComponent();
  const baseElementId = component ? component.rootId : currentPageId;
  // What the last tab left on each side, for a new tab to open with — never followed: another tab's panels are its own.
  const [lastLeft, setLastLeft] = useStorage<string[]>(LAST_PANELS_LEFT_KEY, [], 'localStorage', false);
  // The element's tools open the first time, nothing being kept yet; from then on, as the person leaves them.
  const [lastRight, setLastRight] = useStorage<string[]>(
    LAST_PANELS_RIGHT_KEY,
    [ELEMENT_TOOLS_PANEL_ID],
    'localStorage',
    false
  );
  // This tab's own, kept through a reload of it (`TAB_PANELS_LEFT_KEY`).
  const [popupsActiveLeft, setPopupsActiveLeft] = useStorage<string[]>(TAB_PANELS_LEFT_KEY, lastLeft, 'sessionStorage');
  const [popupsActiveRight, setPopupsActiveRight] = useStorage<string[]>(
    TAB_PANELS_RIGHT_KEY,
    lastRight,
    'sessionStorage'
  );
  const [leftWidth, setLeftWidth] = useStorage('builder-state.popupSidePanel.width.left', LEFT_PANEL_WIDTH);
  // Its share of a narrow window at most (below 1280 px) — the right's the larger, its tools need it — the canvas
  // between the two panels keeping half the window to work in.
  const leftRoom = useSidePanelRoom(PANEL_MIN_WIDTH + RAIL_WIDTH, 0.22);
  // What replaces the canvas: an entry of the sidebar that is a whole view. An id kept from an older builder names
  // nothing here, and the canvas is drawn.
  const activeView = popupsActiveLeft[0];
  const fullView = isFullViewId(activeView) ? fullViewOf(activeView, externalStyle) : undefined;

  const handleChangePopups = useCallback(
    (placement: PopupPlacement, _state: PopupUpdateState, popups: Record<PopupPlacement, PopupInstance[]>) => {
      const valueParsed = popups[placement].filter(p => p.active).map(p => p.id);
      if (placement === 'left') {
        setPopupsActiveLeft(valueParsed);
        setLastLeft(valueParsed);
      } else if (placement === 'right') {
        setPopupsActiveRight(valueParsed);
        setLastRight(valueParsed);
      }
    },
    [setLastLeft, setLastRight, setPopupsActiveLeft, setPopupsActiveRight]
  );

  const builderHandler = useCallback(
    (event: EventBridgeEvent, data: unknown[]) => void eventBridge.emit('main', event, ...data),
    [eventBridge]
  );

  const { may } = useSpaceAccess();
  // The active ids are read as the panels open: what the person opens afterwards is the panels' own state. They open
  // again whenever a component is opened or closed — the scope they are drawn in is keyed by it — and then they have to
  // open as the person left them, not as they were when the builder loaded.
  const [opened, setOpened] = useState(() => ({
    scope: component?.id,
    may,
    popups: getPopups({ activeIds: popupsActiveLeft, activeIdsRight: popupsActiveRight, may })
  }));
  if (opened.scope !== component?.id || opened.may !== may) {
    setOpened({
      scope: component?.id,
      may,
      popups: getPopups({ activeIds: popupsActiveLeft, activeIdsRight: popupsActiveRight, may })
    });
  }

  const { popups } = opened;

  return (
    <SidebarPanelProvider>
      <ActivityFocusProvider>
        <InboxProvider>
          <CommentsProvider>
            <ReviewsProvider>
              <BranchChangesProvider>
                <SinceLastLooked />
                <CanvasControlsProvider>
                  <div className="flex grow flex-col overflow-auto">
                    {/* The space's families, in the EDITOR's document — the canvas is an iframe, and nothing it loads reaches
          the panels that have to draw a font's name in its own typeface. */}
                    <FontPreviews />
                    <TestStudioProvider>
                      {/* Where each collaborator is, for the header's avatars to go there and the canvas to show them. */}
                      <CollaboratorPlacesProvider>
                        <BuilderSearch>
                          {/* The builder's own modals — Publish first — drawn inside its providers: opened from the outer
                        one, they read none of them (the sidebar's panels, the reviews' policies, the canvas). */}
                          <ModalProvider>
                            <ShortcutsHelpProvider>
                              <AppHeader />
                              <StoreProvider
                                key={component?.id ?? ''}
                                inherit="live"
                                name="OpenComponent"
                                value={scope}
                              >
                                <BuilderProvider baseElementId={baseElementId} onHandler={builderHandler}>
                                  <PopupProvider
                                    popups={popups}
                                    multi
                                    multiExpanded
                                    onChange={handleChangePopups}
                                    renderLeftPopup={false}
                                    renderRightPopup={false}
                                    renderFloatingPopup={!previewMode}
                                  >
                                    <SidebarPanelOpener linkable={LINKABLE_PANELS} />
                                    <ShortcutsProvider>
                                      <div className="bg-ui-backdrop relative flex max-w-screen grow basis-0 overflow-hidden">
                                        {/* A whole view is not the page previewed: its sidebar stays, the Tests view's canvas in preview. */}
                                        {(!previewMode || fullView) && (
                                          <SidePanel
                                            placement="left"
                                            minWidth={leftRoom.minWidth}
                                            maxWidth={leftRoom.maxWidth}
                                            width={leftWidth}
                                            onResize={setLeftWidth}
                                          />
                                        )}
                                        <div className="flex grow basis-0 flex-col overflow-hidden">
                                          {fullView}
                                          {!fullView && (
                                            <ContainerDefault externalStyle={externalStyle} previewMode={previewMode} />
                                          )}
                                        </div>
                                      </div>
                                    </ShortcutsProvider>
                                  </PopupProvider>
                                </BuilderProvider>
                              </StoreProvider>
                            </ShortcutsHelpProvider>
                          </ModalProvider>
                        </BuilderSearch>
                      </CollaboratorPlacesProvider>
                    </TestStudioProvider>
                  </div>
                </CanvasControlsProvider>
              </BranchChangesProvider>
            </ReviewsProvider>
          </CommentsProvider>
        </InboxProvider>
      </ActivityFocusProvider>
    </SidebarPanelProvider>
  );
};

export default AppContainer;
