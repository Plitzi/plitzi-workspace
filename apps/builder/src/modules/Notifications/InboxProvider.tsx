import { useCallback, useMemo } from 'react';

import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import { unreadAbout } from './helpers';
import InboxContext from './InboxContext';
import useInbox from './useInbox';

import type { InboxAbout, InboxContextValue } from './InboxContext';
import type { ReactNode } from 'react';

export type InboxProviderProps = { children: ReactNode };

/**
 * The reader's inbox, one for the builder: the bell counts it, and the panels that open what a notice is about — a
 * thread, a review — mark it read as it is opened, so the bell never asks again about what was read elsewhere.
 */
const InboxProvider = ({ children }: InboxProviderProps) => {
  const { webId } = useBuilderNetwork();
  const { items, unread, more, loadingMore, loadMore, refresh, markRead } = useInbox();

  const markReadAbout = useCallback(
    (about: InboxAbout) => {
      const ids = unreadAbout(items, webId, about);
      if (ids.length > 0) {
        void markRead(ids);
      }
    },
    [items, markRead, webId]
  );

  const value = useMemo<InboxContextValue>(
    () => ({ items, unread, more, loadingMore, loadMore, refresh, markRead, markReadAbout }),
    [items, loadMore, loadingMore, markRead, markReadAbout, more, refresh, unread]
  );

  return <InboxContext value={value}>{children}</InboxContext>;
};

export default InboxProvider;
