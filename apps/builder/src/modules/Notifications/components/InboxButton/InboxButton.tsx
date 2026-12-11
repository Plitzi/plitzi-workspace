import IconGroup from '@plitzi/plitzi-ui/IconGroup';
import clsx from 'clsx';
import { use, useCallback, useState } from 'react';

import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';
import { COMMENTS_PANEL_ID, CommentsContext } from '@pmodules/Comments';
import { ACTIVITY_PANEL_ID } from '@pmodules/History';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import { REVIEWS_PANEL_ID, ReviewsContext } from '@pmodules/Reviews';

import InboxRow from './components/InboxRow';
import NotificationSettings from './components/NotificationSettings';
import { otherSpaceUrl } from '../../helpers';
import useInbox from '../../useInbox';
import useTimeZoneSync from '../../useTimeZoneSync';

import type { InboxItem } from '@plitzi/sdk-shared/notifications';

/**
 * The reader's inbox, a bell in the header: what happened that is theirs to know, across their spaces, unread ones
 * counted — each opened where it happened — and their choices of what reaches them.
 */
const InboxButton = () => {
  const { items, unread, refresh, markRead } = useInbox();
  useTimeZoneSync();
  const { webId } = useBuilderNetwork();
  const { openPanel } = use(SidebarPanelContext);
  const { focusOn } = use(CommentsContext);
  const { focusReview } = use(ReviewsContext);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'inbox' | 'settings'>('inbox');

  const handleToggle = useCallback(() => {
    setOpen(was => !was);
    void refresh();
  }, [refresh]);

  const handleInbox = useCallback(() => setView('inbox'), []);

  const handleSettings = useCallback(() => setView('settings'), []);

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

      setOpen(false);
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

      openPanel(ACTIVITY_PANEL_ID);
    },
    [focusOn, focusReview, markRead, openPanel, webId]
  );

  return (
    <span className="relative">
      <IconGroup className="h-8" size="md">
        <IconGroup.Icon
          title={unread > 0 ? `Inbox · ${String(unread)} unread` : 'Inbox'}
          cursor="pointer"
          onClick={handleToggle}
        >
          <span className="relative inline-block">
            <i className="fa-regular fa-bell" aria-hidden />
            {unread > 0 && (
              <span className="bg-primary-600 absolute -top-1.5 -right-2 min-w-3.5 rounded-full px-1 text-center text-[9px] leading-3.5 font-semibold text-white">
                {unread > 9 ? '9+' : unread}
              </span>
            )}
          </span>
        </IconGroup.Icon>
      </IconGroup>
      {open && (
        <section
          aria-label="Inbox"
          className="bg-ui-overlay border-ui-line text-ui-fg absolute top-9 right-0 z-[1000] flex max-h-[70vh] w-96 max-w-[calc(100vw-32px)] flex-col overflow-hidden rounded-lg border text-xs shadow-xl"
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
            {view === 'settings' && <NotificationSettings />}
          </div>
        </section>
      )}
    </span>
  );
};

export default InboxButton;
