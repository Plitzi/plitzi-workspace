import Flex from '@plitzi/plitzi-ui/Flex';
import { get } from '@plitzi/plitzi-ui/helpers';
import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import PageOverview from '@plitzi/plitzi-ui/icons/PageOverview';
import PageOverviewZoom from '@plitzi/plitzi-ui/icons/PageOverviewZoom';
import { usePopup } from '@plitzi/plitzi-ui/Popup';
import clsx from 'clsx';
import { useCallback, use, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';

import { getPageFullPath } from '@plitzi/sdk-navigation';
import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { useTheme, SPACE_THEME_AREA } from '@plitzi/sdk-shared/theme/react';
import AppContext from '@pmodules/App/AppContext';
import { activatePanel } from '@pmodules/App/components/SidebarPanelOpener/helpers';
import { ToolButton } from '@pmodules/App/components/ToolGroup';
import atPlace from '@pmodules/App/helpers/atPlace';
import useOpenBranches from '@pmodules/Branches/hooks/useOpenBranches';
import { siteAddressOf } from '@pmodules/Network/helpers/siteAddress';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import CanvasPlace from './CanvasPlace';
import PreviewVisitor from './PreviewVisitor';
import { ELEMENT_TOOLS_PANEL_ID, ELEMENT_TOOLS_TAB_KEY } from '../../panel';

import type { Element } from '@plitzi/sdk-shared';

export type BuilderAreaHeaderProps = {
  baseElementId: string;
  element?: Element;
  /** Of the pages seen at once, whether this is the one being edited. */
  isActive?: boolean;
  headerTitle?: string;
  previewMode?: boolean;
};

const BuilderAreaHeader = ({
  baseElementId,
  element,
  isActive = false,
  headerTitle = '',
  previewMode = false
}: BuilderAreaHeaderProps) => {
  const [[pageFolders, definition, pageDefinitions, elementSelected, setSelected]] = useBuilderStore([
    'schema.pageFolders',
    'schema.definition',
    'pageDefinitions',
    'elementSelected',
    'setSelected'
  ]);
  const { popupManager } = usePopup();
  const { reloadPage, newVisitor } = use(AppContext);
  const { multiPagesMode, setMultiPagesMode, hasMultiPages, builderSetBaseContext, baseElementIdOriginal, mode } =
    use(BuilderContext);
  const {
    place,
    server: { basePath, spacesDomain }
  } = useBuilderNetwork();

  const handleClickBackToInstance = useCallback(() => builderSetBaseContext(), [builderSetBaseContext]);
  const { branches } = useOpenBranches();
  // On a branch, the address is the branch's preview: what the canvas draws, where a visitor given it would see it.
  const branchPreview =
    place.branch === undefined ? undefined : branches?.find(each => each.name === place.branch)?.previewUrl;

  /**
   * This control owns how the SPACE is painted, everywhere it is painted — the canvas under this header and every
   * `BuilderAreaPreview` too. It is not the editor's own theme, and it goes back to following it when that moves.
   */
  const { theme: themeArea, resolvedTheme, toggleTheme: handleClickTheme } = useTheme(SPACE_THEME_AREA);
  // The computer's while the space follows the system; else the look a press goes to.
  const themeIcon = { system: 'fa-solid fa-desktop', dark: 'fa-solid fa-sun', light: 'fa-solid fa-moon' }[themeArea];

  const handleClickMultipage = useCallback(() => {
    if (elementSelected) {
      setSelected(undefined);
    }

    setMultiPagesMode(!multiPagesMode);
  }, [elementSelected, multiPagesMode, setMultiPagesMode, setSelected]);

  const navigate = useNavigate();
  const handleClickZoomIn = useCallback(() => {
    handleClickMultipage();
    void navigate(atPlace(basePath ? `${basePath}/${baseElementId}` : baseElementId));
  }, [baseElementId, basePath, handleClickMultipage, navigate]);

  const [, setElementTool] = useStorage(ELEMENT_TOOLS_TAB_KEY, 'style');
  const handleClickSettings = useCallback(() => {
    setSelected(baseElementId);
    setElementTool('settings');
    activatePanel(popupManager, ELEMENT_TOOLS_PANEL_ID);
  }, [baseElementId, popupManager, setElementTool, setSelected]);

  const fullpath = useMemo(() => {
    const path = getPageFullPath(pageDefinitions, pageFolders, baseElementId, true);
    if (path === '/') {
      return '';
    }

    return path;
  }, [pageDefinitions, pageFolders, baseElementId]);

  const title = get(element, 'attributes.name', 'Page') as string;
  const defaultPage = get(element, 'attributes.default', false) as boolean;

  // Where this deployment serves the space — plitzi.local on a machine — never the cloud's when it is not; a branch at
  // its preview's address.
  const domain = useMemo(() => {
    const path = defaultPage ? '' : fullpath.replaceAll('//', '/');
    if (branchPreview) {
      return `${branchPreview.replace(/\/$/u, '')}${path}`;
    }

    return siteAddressOf(definition.permanentUrl, spacesDomain, path);
  }, [branchPreview, definition, defaultPage, fullpath, spacesDomain]);

  // Opened inside a layout or a component from a page: a level the breadcrumb says, and goes back up from.
  const inside = useMemo(() => {
    if (multiPagesMode || baseElementIdOriginal === baseElementId || !element) {
      return undefined;
    }

    const label = get(element, 'definition.label', '');
    const named = typeof element.attributes.name === 'string' ? element.attributes.name : '';
    const opened: unknown = get(pageDefinitions, `${baseElementIdOriginal}.attributes.name`);
    const pageName = typeof opened === 'string' ? opened : '';

    return {
      page: pageName || 'the page',
      name: label || named || element.id,
      kind: element.definition.type === 'layoutContainer' ? ('layout' as const) : ('component' as const),
      onBack: handleClickBackToInstance
    };
  }, [baseElementId, baseElementIdOriginal, element, handleClickBackToInstance, multiPagesMode, pageDefinitions]);

  const pageTitle = useMemo(() => {
    if (headerTitle) {
      return headerTitle;
    }

    if (multiPagesMode) {
      return title;
    }

    return domain;
  }, [headerTitle, multiPagesMode, domain, title]);

  // The host gives way first: which page this is, is what an address is looked at for.
  const address = useMemo(() => {
    if (pageTitle !== domain || !URL.canParse(domain)) {
      return undefined;
    }

    const { host, pathname } = new URL(domain);

    return { host, path: decodeURI(pathname) };
  }, [domain, pageTitle]);

  return (
    // Its own width decides (a container): a canvas drawn as a phone is narrow whatever the window — under 640 px the
    // bar keeps what a phone's needs, tighter, the address taking what is left.
    <div className="@container/canvasbar shrink-0">
      <Flex
        items="center"
        gap={4}
        className="border-ui-line bg-ui-raised h-10 min-h-10 rounded-tl-lg rounded-tr-lg border-b px-4 @max-[640px]/canvasbar:gap-2 @max-[640px]/canvasbar:px-2"
      >
        <CanvasPlace {...(inside ? { inside } : {})} />
        {defaultPage && (
          <span role="img" title="The home page" aria-label="The home page" className="text-primary-ui">
            <i className="fa-solid fa-house" aria-hidden />
          </span>
        )}
        {previewMode && (
          <>
            <ToolButton
              title="Reload the page"
              hint="like pressing F5: data kept for this visit is cleared, stored data stays"
              icon="fa-solid fa-rotate-right"
              onClick={reloadPage}
            />
            <ToolButton
              title="Show the page to a new visitor"
              hint="with no stored data. Each A/B test you have not set by hand is drawn again"
              icon="fa-solid fa-user-plus"
              onClick={newVisitor}
            />
          </>
        )}
        <Flex
          items="center"
          grow
          className="border-ui-line dark:text-ui-fg-subtle h-7 min-w-16 overflow-hidden rounded-lg border px-3 select-none @max-[640px]/canvasbar:px-2"
        >
          <div
            title={address ? domain : undefined}
            className={clsx('flex w-full min-w-0 text-[13px]', {
              'text-ui-fg font-medium': multiPagesMode && isActive
            })}
          >
            <span className="min-w-0 truncate">{address?.host ?? pageTitle}</span>
            {address && <span className="text-ui-fg max-w-[70%] shrink-0 truncate">{address.path}</span>}
          </div>
        </Flex>
        <PreviewVisitor />
        <Flex items="center" gap={1}>
          <ToolButton
            title={`Show the space in ${resolvedTheme === 'dark' ? 'light' : 'dark'}`}
            icon={themeIcon}
            onClick={handleClickTheme}
          />
          {!previewMode && (
            <>
              {hasMultiPages && !multiPagesMode && (
                <ToolButton title="Zoom out to every page" onClick={handleClickMultipage}>
                  <PageOverview className="h-4 w-4" />
                </ToolButton>
              )}
              {hasMultiPages && multiPagesMode && (
                <ToolButton title="Zoom in on this page" onClick={handleClickZoomIn}>
                  <PageOverviewZoom className="h-4 w-4" />
                </ToolButton>
              )}
              <ToolButton title="Page settings" icon="fa-solid fa-gear" onClick={handleClickSettings} />
              {mode === 'normal' && (
                <a
                  href={domain}
                  target="_blank"
                  rel="noreferrer"
                  title="Go to your space"
                  aria-label="Open your site in a new tab"
                  className="hover:bg-ui-active flex size-7 shrink-0 items-center justify-center rounded-md"
                >
                  <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden />
                </a>
              )}
            </>
          )}
        </Flex>
      </Flex>
    </div>
  );
};

export default BuilderAreaHeader;
