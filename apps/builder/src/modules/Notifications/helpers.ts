import { notificationSearch } from '@plitzi/sdk-shared/notifications';

import type { InboxItem, NotificationKind, SpaceEventKind } from '@plitzi/sdk-shared/notifications';

/** What each kind of notice is, as the settings list it: what it is about. */
export const KIND_SAID: Readonly<Record<NotificationKind, string>> = {
  mention: 'Someone mentions you',
  assigned: 'A comment is assigned to you',
  'review-requested': 'You are asked to review a version',
  'review-approved': 'A version you sent for review is approved',
  'review-changes': 'Changes are requested on your version',
  'review-rejected': 'Your version is rejected',
  published: 'A space you follow is published',
  'followed-change': 'Something you follow changes',
  'branch-behind': 'The draft moves ahead of your branch'
};

/** What each of a space's events is, as its webhooks and Slack channel offer them. */
export const EVENT_SAID: Readonly<Record<SpaceEventKind, string>> = {
  'comment.opened': 'A comment is opened',
  'comment.replied': 'A comment gets a reply',
  'comment.resolved': 'A comment is resolved',
  'review.requested': 'A review is requested',
  'review.approved': 'A version is approved',
  'review.changes_requested': 'Changes are requested on a version',
  'review.rejected': 'A version is rejected',
  'release.published': 'A domain is published',
  'release.rolled_back': 'A domain is rolled back'
};

/** The zone the browser keeps its clock in: what the digest's 8:00 is read by. */
export const browserTimeZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * The builder's address for an item of another space: this one's address, the space's id changed — or none when this
 * builder is not at a space's own address.
 */
export const otherSpaceUrl = (pathname: string, item: InboxItem): string | undefined => {
  if (!/\/spaces\/\d+\//.test(pathname)) {
    return undefined;
  }

  return `${pathname.replace(/\/spaces\/\d+\//, `/spaces/${String(item.spaceId)}/`)}?${notificationSearch(item.link).toString()}`;
};

/**
 * This builder's address on what an item of this space is about, when that is on another branch — or the draft — than
 * the one open: moved to in place (`WorkingPlaceContext.go`), the panel and what it brings forward asked by the address
 * as a mail's link asks them. None when it is where the builder works now.
 */
export const elsewhereUrl = (href: string, item: InboxItem, workingBranch: string | undefined): string | undefined => {
  if (item.link.branch === workingBranch) {
    return undefined;
  }

  const url = new URL(href);
  url.search = notificationSearch(item.link).toString();

  return url.toString();
};

/** `3 min`, `2 h`, `5 d`: how long ago, short. */
export const agoShort = (at: number, now = Date.now()): string => {
  const minutes = Math.max(1, Math.round((now - at) / 60_000));
  if (minutes < 60) {
    return `${String(minutes)} min`;
  }

  const hours = Math.round(minutes / 60);

  return hours < 24 ? `${String(hours)} h` : `${String(Math.round(hours / 24))} d`;
};

/** `1 thread`, `3 threads`: a count with its noun, for a number that says how much an average is worth. */
export const countOf = (count: number, noun: string): string => `${String(count)} ${count === 1 ? noun : `${noun}s`}`;

/**
 * `under a minute`, `25 min`, `3 h 20 min`, `2.5 d`: how long something takes, said in the unit a person reads it in —
 * a team that answers in minutes never reads `0 h`.
 */
export const durationWords = (hours: number): string => {
  const minutes = Math.round(hours * 60);
  if (minutes < 1) {
    return 'under a minute';
  }

  if (minutes < 60) {
    return `${String(minutes)} min`;
  }

  if (minutes < 24 * 60) {
    const rest = minutes % 60;

    return rest === 0
      ? `${String(Math.floor(minutes / 60))} h`
      : `${String(Math.floor(minutes / 60))} h ${String(rest)} min`;
  }

  return `${String(Math.round((hours / 24) * 10) / 10)} d`;
};

/** The inbox's width, and how far it stands from the bell and the window's edges. */
const INBOX_WIDTH = 384;

const GAP = 8;

/** Where the inbox opens: under the bell, its right edge on the bell's, kept inside the window. */
export const inboxPlace = (
  bell: Pick<DOMRect, 'bottom' | 'right'>,
  windowWidth: number
): { top: number; left: number } => ({
  top: bell.bottom + GAP,
  left: Math.max(GAP, Math.min(bell.right - INBOX_WIDTH, windowWidth - INBOX_WIDTH - GAP))
});

/** The unread notices of this space about what was opened: a thread among `threadIds`, or the review `reviewId`. */
export const unreadAbout = (
  items: readonly InboxItem[],
  spaceId: number,
  { threadIds = [], reviewId }: { threadIds?: readonly string[]; reviewId?: string }
): string[] =>
  items
    .filter(
      item =>
        !item.read &&
        item.spaceId === spaceId &&
        ((item.link.threadId !== undefined && threadIds.includes(item.link.threadId)) ||
          (reviewId !== undefined && item.link.reviewId === reviewId))
    )
    .map(item => item.id);

/**
 * The inbox after its newest page is read again: that page as it is now, then the older items already loaded past it —
 * what "Load more" brought stays while the newest page refreshes.
 */
export const withNewestPage = (loaded: readonly InboxItem[], page: readonly InboxItem[]): InboxItem[] => {
  const last = page.at(-1);
  if (!last) {
    return [];
  }

  const fresh = new Set(page.map(item => item.id));

  return [...page, ...loaded.filter(item => !fresh.has(item.id) && item.at < last.at)];
};
