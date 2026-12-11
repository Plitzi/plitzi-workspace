import { useCallback, useEffect, useState } from 'react';

import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import type { InboxItem } from '@plitzi/sdk-shared/notifications';

/** How often the inbox is read again while the builder is open: notices are a person's, on no space's channel. */
const EVERY_MS = 60_000;

/** The reader's inbox, read as the builder opens and every minute after, with how to mark items read. */
const useInbox = () => {
  const { query, mutate } = useBuilderNetwork();
  const [items, setItems] = useState<InboxItem[]>([]);
  const [unread, setUnread] = useState(0);

  const refresh = useCallback(async () => {
    const answer = await query('Inbox', {}, 'network-only', true);
    if (answer.result) {
      setItems(answer.result.Inbox.items);
      setUnread(answer.result.Inbox.unread);
    }
  }, [query]);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), EVERY_MS);

    return () => clearInterval(timer);
  }, [refresh]);

  const markRead = useCallback(
    async (ids?: string[]) => {
      await mutate('InboxMarkRead', ids ? { ids } : {}, true);
      setItems(list => list.map(item => (!ids || ids.includes(item.id) ? { ...item, read: true } : item)));
      setUnread(count => (ids ? Math.max(0, count - ids.length) : 0));
    },
    [mutate]
  );

  return { items, unread, refresh, markRead };
};

export default useInbox;
