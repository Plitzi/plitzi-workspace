import { useCallback, useEffect, useRef, useState } from 'react';

import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import { withNewestPage } from './helpers';

import type { InboxItem } from '@plitzi/sdk-shared/notifications';

/** How often the inbox is read again while the builder is open: notices are a person's, on no space's channel. */
const EVERY_MS = 60_000;

/**
 * The reader's inbox: its newest page read as the builder opens and every minute after, older pages on asking
 * (`loadMore`) — kept while the newest refreshes — with how to mark items read.
 */
const useInbox = () => {
  const { query, mutate } = useBuilderNetwork();
  const [items, setItems] = useState<InboxItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [more, setMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  // Once older pages are loaded, they say whether more are past them; the newest page says it only until then.
  const loadedOlder = useRef(false);

  const refresh = useCallback(async () => {
    const answer = await query('Inbox', {}, 'network-only', true);
    if (answer.result) {
      const { items: page, unread: count, more: past } = answer.result.Inbox;
      setItems(loaded => withNewestPage(loaded, page));
      if (!loadedOlder.current) {
        setMore(past);
      }

      setUnread(count);
    }
  }, [query]);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), EVERY_MS);

    return () => clearInterval(timer);
  }, [refresh]);

  const loadMore = useCallback(async () => {
    const last = items.at(-1);
    if (!last) {
      return;
    }

    setLoadingMore(true);
    const answer = await query('Inbox', { after: last.id }, 'network-only', true);
    setLoadingMore(false);
    if (answer.result) {
      const { items: page, more: past } = answer.result.Inbox;
      loadedOlder.current = true;
      setItems(loaded => [...loaded, ...page.filter(item => !loaded.some(each => each.id === item.id))]);
      setMore(past);
    }
  }, [items, query]);

  const markRead = useCallback(
    async (ids?: string[]) => {
      // Read as what they are about was opened, a refusal is not worth a word: they stay unread, and are asked again.
      const answer = await mutate('InboxMarkRead', ids ? { ids } : {}, ids !== undefined);
      if (!answer.success) {
        return;
      }

      setItems(list => list.map(item => (!ids || ids.includes(item.id) ? { ...item, read: true } : item)));
      setUnread(count => (ids ? Math.max(0, count - (answer.result ?? ids.length)) : 0));
    },
    [mutate]
  );

  return { items, unread, more, loadingMore, loadMore, refresh, markRead };
};

export default useInbox;
