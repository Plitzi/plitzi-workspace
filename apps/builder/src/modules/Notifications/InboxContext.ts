import { createContext } from 'react';

import type { InboxItem } from '@plitzi/sdk-shared/notifications';

/** What a notice is about, as the builder opens it: a comment thread, or a version's review. */
export type InboxAbout = { threadIds?: readonly string[]; reviewId?: string };

export type InboxContextValue = {
  items: InboxItem[];
  unread: number;
  refresh: () => Promise<void>;
  /** Whether older items are past those loaded, and the way to load the next page of them. */
  more: boolean;
  loadingMore: boolean;
  loadMore: () => Promise<void>;
  /** The items named read — every unread one when none is named. */
  markRead: (ids?: string[]) => Promise<void>;
  /**
   * What the reader just opened, wherever they opened it — a thread in the Comments panel or on the canvas, a review in
   * the Reviews panel: the notices about it on this space are read, as if opened from the inbox.
   */
  markReadAbout: (about: InboxAbout) => void;
};

const noop = () => Promise.resolve();

const InboxContext = createContext<InboxContextValue>({
  items: [],
  unread: 0,
  refresh: noop,
  more: false,
  loadingMore: false,
  loadMore: noop,
  markRead: noop,
  markReadAbout: () => undefined
});

export default InboxContext;
