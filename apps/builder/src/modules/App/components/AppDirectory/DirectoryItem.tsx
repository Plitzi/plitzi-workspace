import ContainerAutoScale from '@plitzi/plitzi-ui/ContainerAutoScale';
import Flex from '@plitzi/plitzi-ui/Flex';
import Icon from '@plitzi/plitzi-ui/Icon';
import Text from '@plitzi/plitzi-ui/Text';
import clsx from 'clsx';
import { useCallback, use, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { isMaintenancePage, isNotFoundPage, isUnavailablePage } from '@plitzi/sdk-shared/navigation';
import AttentionMark from '@pmodules/App/components/AttentionMark';
import atPlace from '@pmodules/App/helpers/atPlace';
import useOpenSettings from '@pmodules/App/hooks/useOpenSettings';
import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';
import BuilderAreaPreview from '@pmodules/Builder/components/BuilderAreaPreview/BuilderAreaPreview';
import { REVIEWS_PANEL_ID, ReviewsContext } from '@pmodules/Reviews';

import { startDrag } from './dragPages';
import ItemActions from './ItemActions';
import { PageIssuesContext } from './pageIssues';
import { pageMarkOf, REVIEW_MARK, reviewMarkSaid } from './pageMark';
import { PageRedirectsContext, redirectsSaid } from './pageRedirects';
import { pageProtection } from './protection';
import SiteMark from './SiteMark';

import type { PagesSection } from './sites';
import type { Element } from '@plitzi/sdk-shared';
import type { MouseEvent } from 'react';

export type DirectoryItemProps = {
  element: Element;
  active?: boolean;
  nestedLevel?: number;
  /** Its site, where it is listed apart from it — a page of one site in a folder both share. */
  siteMark?: PagesSection | undefined;
  /** Where a page answers — its folders' slugs and its own — said where its name is pointed at. */
  path?: string;
};

const DirectoryItem = ({ element, active = false, nestedLevel = 0, siteMark, path }: DirectoryItemProps) => {
  const [zoom, setZoom] = useState(false);
  const issues = use(PageIssuesContext).get(element.id);
  const redirectsHere = use(PageRedirectsContext).get(element.id);
  const openSettings = useOpenSettings();
  const { pageStatus, pagesReview, focusReview } = use(ReviewsContext);
  const reviewStatus = pageStatus.get(element.id);
  const { openPanel } = use(SidebarPanelContext);
  const { eventBridge } = use(EventBridgeContext);
  const styleMemo = useMemo(() => ({ paddingLeft: nestedLevel * 16 }), [nestedLevel]);

  const handleClickZoom = useCallback(() => setZoom(state => !state), []);

  const {
    id,
    attributes: { name, default: defaultPage },
    definition: { label, type }
  } = element as Element & { attributes: { name: string; default: boolean } };

  // The page of every address nothing else answers in its place — the space, or its folder — sent with status 404.
  const notFound = type !== 'layoutContainer' && isNotFoundPage(element.attributes);
  const maintenance = type !== 'layoutContainer' && isMaintenancePage(element.attributes);
  const unavailable = type !== 'layoutContainer' && isUnavailablePage(element.attributes);
  const mark = useMemo(() => pageMarkOf(type, element.attributes, path), [type, element.attributes, path]);

  const protection = useMemo(
    () => (type === 'layoutContainer' ? undefined : pageProtection(element.attributes)),
    [type, element.attributes]
  );

  const handleClick = useCallback(
    (e: MouseEvent) => {
      if (type === 'layoutContainer') {
        e.stopPropagation();
        e.preventDefault();
        void eventBridge.emit('builder', 'builderSetBaseContext', id);
      }
    },
    [eventBridge, id, type]
  );

  // The review a mark is about, opened from it: the one the page stands as — approved, or waiting — and for a page
  // changed since, the one waiting, else the approved.
  const handleReviewMark = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();
      const reviewId =
        reviewStatus === 'approved' ? pagesReview?.approvedId : (pagesReview?.pendingId ?? pagesReview?.approvedId);
      if (reviewId) {
        focusReview(reviewId);
      }

      openPanel(REVIEWS_PANEL_ID);
    },
    [focusReview, openPanel, pagesReview, reviewStatus]
  );

  const handleRedirectsMark = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();
      openSettings('redirects');
    },
    [openSettings]
  );
  const redirectsLabel = redirectsHere ? redirectsSaid(redirectsHere) : '';
  const reviewSaid = reviewStatus
    ? reviewMarkSaid(reviewStatus, pagesReview?.environment, pagesReview?.pendingId !== undefined)
    : '';

  return (
    // The page open is marked by its row, not only its colour: found at a glance in a long list.
    <Flex
      className={clsx(
        'group min-h-7 rounded-md px-1.5',
        zoom ? 'items-start' : 'items-center',
        active ? 'bg-primary-500/10' : 'hover:bg-ui-hover'
      )}
    >
      <Link
        to={atPlace(id)}
        relative="path"
        className="flex min-w-0 grow basis-0 flex-col"
        onClick={handleClick}
        // Dragged onto a folder or a site of the panel, it moves there.
        draggable
        onDragStart={e => startDrag(e, { kind: 'element', id })}
        {...(path ? { title: path } : {})}
      >
        <Flex basis={0} grow gap={2} items="center" justify="between">
          <Flex grow items="center" basis={0} gap={2} className="overflow-hidden" style={styleMemo}>
            {/* What the page is, in its icon: a layout, the home, the 404, the maintenance page, the unavailable page, a template, a page. */}
            <Icon
              size="sm"
              cursor="pointer"
              active={active}
              intent={active ? 'primary' : 'custom'}
              icon={mark.icon}
              {...(mark.className && !active ? { className: mark.className } : {})}
              title={mark.title}
              {...(mark.special ? { role: 'img', 'aria-label': mark.title } : {})}
            />
            <Text size="sm" isTruncated active={active}>
              {name ? name : label ? label : type}
            </Text>
            {siteMark && <SiteMark section={siteMark} />}
            {reviewStatus && (
              <button
                type="button"
                title={reviewSaid}
                aria-label={reviewSaid}
                className="hover:bg-ui-active flex shrink-0 cursor-pointer items-center rounded p-0.5"
                onClick={handleReviewMark}
              >
                <Icon
                  size="xs"
                  intent="custom"
                  icon={REVIEW_MARK[reviewStatus].icon}
                  className={REVIEW_MARK[reviewStatus].className}
                />
              </button>
            )}
            {issues && (
              <AttentionMark
                count={issues.count}
                tone={issues.broken ? 'danger' : 'caution'}
                label={`${String(issues.count)} ${issues.count === 1 ? 'thing' : 'things'} to check here. The list in the header has the details`}
              />
            )}
            {redirectsHere && (
              <button
                type="button"
                title={redirectsLabel}
                aria-label={redirectsLabel}
                className="hover:bg-ui-active text-ui-fg-subtle flex shrink-0 cursor-pointer items-center rounded p-0.5"
                onClick={handleRedirectsMark}
              >
                <Icon size="xs" intent="custom" icon="fa-solid fa-diamond-turn-right" />
              </button>
            )}
            {protection && (
              <Icon
                size="xs"
                intent="custom"
                icon="fa-solid fa-lock"
                title={protection.says}
                role="img"
                aria-label={protection.says}
                className="text-ui-fg-subtle shrink-0"
              />
            )}
          </Flex>
        </Flex>
        {zoom && (
          <div className="border-ui-line-strong relative my-2 rounded-sm border">
            <ContainerAutoScale className="flex h-37.5 w-full items-center justify-center overflow-hidden rounded-sm">
              <BuilderAreaPreview id={id} className="h-full w-full" previewMode />
            </ContainerAutoScale>
          </div>
        )}
      </Link>
      <ItemActions
        id={id}
        type={type}
        zoom={zoom}
        defaultPage={defaultPage}
        notFound={notFound}
        maintenance={maintenance}
        unavailable={unavailable}
        onZoom={handleClickZoom}
      />
    </Flex>
  );
};

export default DirectoryItem;
