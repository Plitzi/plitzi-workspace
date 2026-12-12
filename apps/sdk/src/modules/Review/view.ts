import type { CommentThread, ReviewGuest, ReviewPage } from '@plitzi/sdk-shared/comments';

/** The overlay's one action, as every line of it names it: pick what to talk about, or the whole page. */
export const ADD_LABEL = 'Add a comment';

/** What the overlay knows of the link: the guest once named, the threads, and where each is — read from its state. */
export type View = {
  guest?: ReviewGuest;
  threads: CommentThread[];
  space: string;
  pages: ReviewPage[];
  elements: Record<string, string>;
};
