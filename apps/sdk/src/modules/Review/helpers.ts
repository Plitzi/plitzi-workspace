import { displayModeAt } from '@plitzi/sdk-shared/style';

import type { CommentContext, CommentThread } from '@plitzi/sdk-shared/comments';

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
  threads: readonly CommentThread[],
  isOnPage: (elementId: string) => boolean
): { here: CommentThread[]; elsewhere: CommentThread[] } => ({
  here: threads.filter(thread => isOnPage(thread.elementId)),
  elsewhere: threads.filter(thread => !isOnPage(thread.elementId))
});

/** Who wrote a message, as the guest reads it: a guest by their name, an agent by its application. */
export const signedBy = (message: CommentThread['messages'][number]): string =>
  message.client
    ? `${message.client} for ${message.author.name || 'the team'}`
    : message.guest
      ? `${message.author.name || 'Guest'} (guest)`
      : message.author.name || 'The team';

/** Where a guest's name is kept in the browser: one per site, so every link of it signs them the same. */
export const GUEST_KEY = 'plitzi-review-guest';
