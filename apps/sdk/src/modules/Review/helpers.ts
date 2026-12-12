import { displayModeAt } from '@plitzi/sdk-shared/style';

import type { CommentContext, ReviewMessage, ReviewThread } from '@plitzi/sdk-shared/comments';

/** The attribute every element of a page is drawn with: its id, what a comment is pinned to. */
export const ELEMENT_MARKER = 'data-plitzi-el';

/** The element of the space a node is in: the nearest one marked, none outside the space's tree. */
export const elementAt = (node: EventTarget | null): HTMLElement | undefined => {
  const start = node instanceof Element ? node : undefined;
  const found = start?.closest(`[${ELEMENT_MARKER}]`);

  return found instanceof HTMLElement ? found : undefined;
};

/** The page being looked at, as the element of the space it is drawn as: what a comment on the whole page is on. */
export const pageRootIn = (root: ParentNode): HTMLElement | undefined =>
  root.querySelector<HTMLElement>(`.plitzi-component__page[${ELEMENT_MARKER}]`) ?? undefined;

/** Where a guest sees the page now: its breakpoint by the window's width, and its theme by the page's own class. */
export const contextOf = (width: number, root: Element): CommentContext => {
  const theme = root.classList.contains('dark') ? 'dark' : root.classList.contains('light') ? 'light' : undefined;

  return { breakpoint: displayModeAt(width), ...(theme ? { theme } : {}) };
};

/** The threads split by where their element is: on this page, or somewhere else of the site. */
export const threadsByPlace = (
  threads: readonly ReviewThread[],
  isOnPage: (elementId: string) => boolean
): { here: ReviewThread[]; elsewhere: ReviewThread[] } => ({
  here: threads.filter(thread => isOnPage(thread.elementId)),
  elsewhere: threads.filter(thread => !isOnPage(thread.elementId))
});

/** Who wrote a message, as the guest reads it: a guest by their name, an agent by its application. */
export const signedBy = (message: ReviewMessage): string =>
  message.client
    ? `${message.client} for ${message.author || 'the team'}`
    : message.guest
      ? `${message.author || 'Guest'} (guest)`
      : message.author || 'The team';

/** Where a guest's name is kept in the browser: one per site, so every link of it signs them the same. */
export const GUEST_KEY = 'plitzi-review-guest';

/** Where the address says which thread to bring forward once the page opens: `#plitzi-thread=<id>`. */
export const THREAD_HASH = 'plitzi-thread';

/** The thread a page was opened for, from its address's hash — none when it names none. */
export const threadAskedIn = (hash: string): string | undefined => {
  const asked = new URLSearchParams(hash.replace(/^#/, '')).get(THREAD_HASH);

  return asked ?? undefined;
};

/** The address of a page on the review link, opened on a thread: the link's token kept, the thread in its hash. */
export const threadAddress = (path: string, reviewParam: string, token: string, threadId: string): string =>
  `${path}?${new URLSearchParams({ [reviewParam]: token }).toString()}#${THREAD_HASH}=${encodeURIComponent(threadId)}`;

/** Each thread's number, as its pin and its card say it: in the order they were opened, so a new one never renumbers. */
export const threadNumbers = (threads: readonly ReviewThread[]): ReadonlyMap<string, number> =>
  new Map([...threads].sort((a, b) => a.createdAt - b.createdAt).map((thread, index) => [thread.id, index + 1]));

/** How long ago a message was written, as a guest reads it beside the name: `just now`, `5 min ago`, `2 d ago`. */
export const agoOf = (at: number, now: number): string => {
  const minutes = Math.floor((now - at) / 60_000);
  if (minutes < 1) {
    return 'just now';
  }

  if (minutes < 60) {
    return `${String(minutes)} min ago`;
  }

  const hours = Math.floor(minutes / 60);

  return hours < 24 ? `${String(hours)} h ago` : `${String(Math.floor(hours / 24))} d ago`;
};

/** How far a pin keeps from the window's edges: what its shape needs to be whole. */
const PIN_MARGIN = 6;

const PIN_SIZE = 24;

/**
 * Where a pin stands in the window: its element's top right corner — kept inside the window while the element is in
 * view, so the pin of an element as wide as the page (the page itself) is never cut at the edge, and stays at the top
 * as the page scrolls under it. An element out of view keeps its corner, out of view with it.
 */
export const pinPlace = (
  box: Pick<DOMRect, 'top' | 'right' | 'bottom'>,
  window: { width: number; height: number }
): { left: number; top: number } => {
  const left = Math.max(PIN_MARGIN, Math.min(box.right - 12, window.width - PIN_SIZE - PIN_MARGIN));
  const inView = box.bottom > PIN_SIZE && box.top < window.height;

  return { left, top: inView ? Math.max(PIN_MARGIN, box.top - 12) : box.top - 12 };
};
