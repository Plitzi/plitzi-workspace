import Button from '@plitzi/plitzi-ui/Button';
import IconGroup from '@plitzi/plitzi-ui/IconGroup';
import clsx from 'clsx';
import { use, useCallback, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';
import WorkingPlaceContext from '@pmodules/App/WorkingPlaceContext';
import { BRANCHES_PANEL_ID, useWorkingBranch } from '@pmodules/Branches';
import { COMMENTS_PANEL_ID, CommentsContext } from '@pmodules/Comments';
import { ACTIVITY_PANEL_ID } from '@pmodules/History';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import { REVIEWS_PANEL_ID, ReviewsContext } from '@pmodules/Reviews';

import ForYou from './components/ForYou';
import InboxRow from './components/InboxRow';
import NotificationSettings from './components/NotificationSettings';
import { elsewhereUrl, inboxPlace, otherSpaceUrl } from '../../helpers';
import InboxContext from '../../InboxContext';
import useTimeZoneSync from '../../useTimeZoneSync';

import type { InboxItem } from '@plitzi/sdk-shared/notifications';

/**
 * The reader's inbox, a bell in the header: what happened that is theirs to know, across their spaces, unread ones
 * counted — each opened where it happened — and their choices of what reaches them.
 */
const InboxButton = () => {
  const { items, unread, refresh, markRead, more, loadingMore, loadMore } = use(InboxContext);
  useTimeZoneSync();
  const { webId } = useBuilderNetwork();
  const { openPanel } = use(SidebarPanelContext);
  const { go } = use(WorkingPlaceContext);
  const workingBranch = useWorkingBranch();
  const { focusOn, waitingForYou: commentsWaiting } = use(CommentsContext);
  const { focusReview, waitingForYou: reviewsWaiting } = use(ReviewsContext);
  // What waits on the reader here — comments for them, reviews asked of them — is "For you", counted there. The bell
  // counts notices unread alone: those read as their thread or review is opened, so reading clears it.
  const waiting = commentsWaiting + reviewsWaiting;
  const counted = unread;
  const [place, setPlace] = useState<{ top: number; left: number } | undefined>();
  const anchor = useRef<HTMLSpanElement>(null);
  const open = place !== undefined;
  const [view, setView] = useState<'inbox' | 'forYou' | 'settings'>('inbox');

  // Drawn over the builder, under the bell: the header scrolls its own row and would cut it.
  const handleToggle = useCallback(() => {
    const rect = anchor.current?.getBoundingClientRect();
    setPlace(was => (was || !rect ? undefined : inboxPlace(rect, window.innerWidth)));
    void refresh();
  }, [refresh]);

  const handleInbox = useCallback(() => setView('inbox'), []);

  const handleSettings = useCallback(() => setView('settings'), []);

  const handleForYou = useCallback(() => setView('forYou'), []);

  const handleOpenThread = useCallback(
    (threadId: string) => {
      setPlace(undefined);
      openPanel(COMMENTS_PANEL_ID);
      focusOn({ threadId });
    },
    [focusOn, openPanel]
  );

  const handleOpenReview = useCallback(
    (reviewId: string) => {
      setPlace(undefined);
      openPanel(REVIEWS_PANEL_ID);
      focusReview(reviewId);
    },
    [focusReview, openPanel]
  );

  const handleLoadMore = useCallback(() => void loadMore(), [loadMore]);

  const handleAllRead = useCallback(() => void markRead(), [markRead]);

  const handleOpen = useCallback(
    (item: InboxItem) => {
      if (!item.read) {
        void markRead([item.id]);
      }

      if (item.spaceId !== webId) {
        const url = otherSpaceUrl(window.location.pathname, item);
        if (url) {
          window.location.assign(url);
        }

        return;
      }

      setPlace(undefined);
      // A thread of a branch is on that branch: the builder goes there, in place, and opens it — never looked for here.
      const elsewhere = elsewhereUrl(window.location.href, item, workingBranch);
      if (elsewhere) {
        go(elsewhere);

        return;
      }

      if (item.link.panel === 'comments') {
        openPanel(COMMENTS_PANEL_ID);
        if (item.link.threadId) {
          focusOn({ threadId: item.link.threadId });
        }

        return;
      }

      if (item.link.panel === 'reviews') {
        openPanel(REVIEWS_PANEL_ID);
        if (item.link.reviewId) {
          focusReview(item.link.reviewId);
        }

        return;
      }

      openPanel(item.link.panel === 'branches' ? BRANCHES_PANEL_ID : ACTIVITY_PANEL_ID);
    },
    [focusOn, focusReview, go, markRead, openPanel, webId, workingBranch]
  );

  return (
    <span ref={anchor} className="relative">
      <IconGroup className="h-8" size="md">
        <IconGroup.Icon
          title={[
            counted > 0 ? `Inbox · ${String(counted)} unread` : 'Inbox',
            ...(waiting > 0 ? [`${String(waiting)} waiting on you`] : [])
          ].join(' · ')}
          cursor="pointer"
          onClick={handleToggle}
        >
          {/* A box of the icon's own size: inline, it took the builder's leading and sat lower than its neighbours. */}
          <span className="relative flex size-full items-center justify-center leading-none">
            <i className="fa-regular fa-bell" aria-hidden />
            {counted > 0 && (
              <span className="bg-primary-600 absolute -top-1.5 -right-2 min-w-3.5 rounded-full px-1 text-center text-[9px] leading-3.5 font-semibold text-white">
                {counted > 9 ? '9+' : counted}
              </span>
            )}
          </span>
        </IconGroup.Icon>
      </IconGroup>
      {open &&
        createPortal(
          <section
            aria-label="Inbox"
            className="bg-ui-overlay border-ui-line text-ui-fg fixed z-[1000] flex max-h-[70vh] w-96 max-w-[calc(100vw-32px)] flex-col overflow-hidden rounded-lg border text-xs shadow-xl"
            style={{ top: `${String(place.top)}px`, left: `${String(place.left)}px` }}
          >
            <header className="border-ui-line flex items-center gap-2 border-b px-3 py-2">
              <button
                type="button"
                className={clsx('cursor-pointer font-medium', { 'text-ui-fg-subtle': view !== 'inbox' })}
                onClick={handleInbox}
              >
                Inbox
              </button>
              <button
                type="button"
                className={clsx('flex cursor-pointer items-center gap-1 font-medium', {
                  'text-ui-fg-subtle': view !== 'forYou'
                })}
                onClick={handleForYou}
              >
                For you
                {waiting > 0 && (
                  <span className="bg-primary-600 min-w-4 rounded-full px-1 text-center text-[10px] leading-4 text-white">
                    {waiting}
                  </span>
                )}
              </button>
              <button
                type="button"
                className={clsx('cursor-pointer font-medium', { 'text-ui-fg-subtle': view !== 'settings' })}
                onClick={handleSettings}
              >
                What reaches me
              </button>
              {view === 'inbox' && unread > 0 && (
                <button
                  type="button"
                  className="text-ui-fg-subtle hover:text-ui-fg ml-auto cursor-pointer"
                  onClick={handleAllRead}
                >
                  Mark all read
                </button>
              )}
            </header>
            <div className="min-h-0 overflow-y-auto">
              {view === 'inbox' && items.length === 0 && (
                <p className="text-ui-fg-subtle p-3">Nothing yet: mentions, reviews and publishes land here.</p>
              )}
              {view === 'inbox' && items.length > 0 && (
                <ul className="divide-ui-line flex flex-col divide-y">
                  {items.map(item => (
                    <InboxRow key={item.id} item={item} here={item.spaceId === webId} onOpen={handleOpen} />
                  ))}
                </ul>
              )}
              {view === 'inbox' && more && (
                <div className="border-ui-line flex justify-center border-t p-2">
                  <Button size="xs" intent="secondary" disabled={loadingMore} onClick={handleLoadMore}>
                    {loadingMore ? 'Loading…' : 'Load more'}
                  </Button>
                </div>
              )}
              {view === 'forYou' && <ForYou onOpenThread={handleOpenThread} onOpenReview={handleOpenReview} />}
              {view === 'settings' && <NotificationSettings />}
            </div>
          </section>,
          document.body
        )}
    </span>
  );
};

export default InboxButton;
