import Flex from '@plitzi/plitzi-ui/Flex';
import { get } from '@plitzi/plitzi-ui/helpers';
import Icon from '@plitzi/plitzi-ui/Icon';
import PageOverview from '@plitzi/plitzi-ui/icons/PageOverview';
import PageOverviewZoom from '@plitzi/plitzi-ui/icons/PageOverviewZoom';
import { usePopup } from '@plitzi/plitzi-ui/Popup';
import clsx from 'clsx';
import { useCallback, use, useMemo } from 'react';
import { Link } from 'react-router-dom';

import { getPageFullPath } from '@plitzi/sdk-navigation';
import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { useTheme, SPACE_THEME_AREA } from '@plitzi/sdk-shared/theme/react';
import AppContext from '@pmodules/App/AppContext';
import useOpenBranches from '@pmodules/Branches/hooks/useOpenBranches';
import { siteAddressOf } from '@pmodules/Network/helpers/siteAddress';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import Transform from '@pmodules/Transformers/Transform';

import CanvasPlace from './CanvasPlace';
import PreviewVisitor from './PreviewVisitor';
import { ELEMENT_TOOLS_PANEL_ID } from '../../panel';

import type { Element } from '@plitzi/sdk-shared';

export type BuilderAreaHeaderProps = {
  baseElementId: string;
  element?: Element;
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
  const { existsPopup, addPopup, popupManager } = usePopup();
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
  const { theme: themeArea, toggleTheme: handleClickTheme } = useTheme(SPACE_THEME_AREA);

  const handleClickTransform = useCallback(() => {
    if (!existsPopup('transform')) {
      addPopup('transform', <Transform />, {
        icon: <i className="fa-brands fa-nfc-symbol text-base" />,
        title: 'Transform And Import',
        height: 400,
        width: 800,
        allowLeftSide: true,
        allowRightSide: true,
        placement: 'floating',
        resizeHandles: ['se']
      });
    }
  }, [addPopup, existsPopup]);

  const handleClickMultipage = useCallback(() => {
    if (elementSelected) {
      setSelected(undefined);
    }

    setMultiPagesMode(!multiPagesMode);
  }, [elementSelected, multiPagesMode, setMultiPagesMode, setSelected]);

  const handleClickSettings = useCallback(() => {
    setSelected(baseElementId);
    popupManager.setActive(ELEMENT_TOOLS_PANEL_ID, true);
  }, [baseElementId, popupManager, setSelected]);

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

  return (
    // Its own width decides (a container): a canvas drawn as a phone is narrow whatever the window — under 640 px the
    // bar keeps what a phone's needs, tighter, the address taking what is left.
    <div className="@container/canvasbar shrink-0">
      <Flex
        items="center"
        gap={4}
        className={clsx(
          'border-ui-line bg-ui-raised h-10 min-h-10 rounded-tl-lg rounded-tr-lg border-b px-4 @max-[640px]/canvasbar:gap-2 @max-[640px]/canvasbar:px-2',
          // A branch is worked on apart: its bar says so before anything is read.
          { 'border-t-2 border-t-amber-400': place.branch !== undefined }
        )}
      >
        <Flex items="center" gap={2}>
          <div
            className={clsx('h-3 w-3 rounded-full @max-[640px]/canvasbar:hidden', {
              'bg-secondary-400': isActive,
              'bg-ui-line-strong': !isActive
            })}
          />
          <div
            className={clsx('h-3 w-3 rounded-full @max-[640px]/canvasbar:hidden', {
              'bg-secondary-400': isActive,
              'bg-ui-line-strong': !isActive
            })}
          />
          <div
            className={clsx('h-3 w-3 rounded-full @max-[640px]/canvasbar:hidden', {
              'bg-secondary-400': isActive,
              'bg-ui-line-strong': !isActive
            })}
          />
        </Flex>
        <CanvasPlace {...(inside ? { inside } : {})} />
        <div
          title="Default Page"
          className={clsx({ 'text-primary-ui': defaultPage, 'text-ui-fg-subtle': !defaultPage })}
        >
          <Icon icon="fas fa-home" />
        </div>
        {previewMode && (
          <>
            <button
              type="button"
              title="Reload — as a browser's F5: what the page set for this visit is emptied, what it keeps stays, and it loads again"
              aria-label="Reload the page"
              className="text-ui-fg-subtle hover:text-ui-fg flex"
              onClick={reloadPage}
            >
              <Icon icon="fa-solid fa-rotate-right" />
            </button>
            <button
              type="button"
              title="New visitor — a first visit: nothing kept, and every test not picked by hand drawn again by its shares"
              aria-label="Show the page to a new visitor"
              className="text-ui-fg-subtle hover:text-ui-fg flex"
              onClick={newVisitor}
            >
              <Icon icon="fa-solid fa-user-plus" />
            </button>
          </>
        )}
        <Flex
          items="center"
          grow
          className="border-ui-line dark:text-ui-fg-subtle h-7 min-w-16 overflow-hidden rounded-lg border px-3 select-none @max-[640px]/canvasbar:px-2"
        >
          <div className="mr-4 w-full truncate">{pageTitle}</div>
        </Flex>
        {!previewMode && (
          <Icon
            icon="fa-brands fa-nfc-symbol"
            className="cursor-pointer @max-[640px]/canvasbar:hidden"
            title="Transform And Import"
            onClick={handleClickTransform}
          />
        )}
        <PreviewVisitor />
        <div title="Theme" className="flex cursor-pointer" onClick={handleClickTheme}>
          {themeArea === 'system' && <Icon icon="fa-solid fa-desktop" />}
          {themeArea === 'dark' && <Icon icon="fa-solid fa-sun" />}
          {themeArea === 'light' && <Icon icon="fa-solid fa-moon" />}
        </div>
        {!previewMode && (
          <Flex items="center" gap={3} className="@max-[640px]/canvasbar:gap-2">
            {hasMultiPages && (
              <div className="cursor-pointer" onClick={handleClickMultipage}>
                {!multiPagesMode && (
                  <Icon title="Zoom into page overview">
                    <PageOverview className="h-4 w-4" />
                  </Icon>
                )}
                {multiPagesMode && (
                  <Link to={basePath ? `${basePath}/${baseElementId}` : baseElementId}>
                    <Icon title="Zoom in on this page">
                      <PageOverviewZoom className="h-4 w-4" />
                    </Icon>
                  </Link>
                )}
              </div>
            )}
            <Icon icon="fas fa-cog" className="cursor-pointer" title="Domain Settings" onClick={handleClickSettings} />
            {mode === 'normal' && (
              <a
                href={domain}
                target="_blank"
                rel="noreferrer"
                title="Go to your space"
                aria-label="Go to your space, in a new tab"
              >
                <Icon icon="fa-solid fa-arrow-up-right-from-square" />
              </a>
            )}
          </Flex>
        )}
      </Flex>
    </div>
  );
};

export default BuilderAreaHeader;
