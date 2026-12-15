import type { NotificationLink } from './types';

/**
 * The builder's address query for a notice's link — `?panel=…&thread=…&review=…&branch=…` — one reading for the
 * platform's mails and webhooks and the builder's inbox: a branch's thread is opened on its branch.
 */
export const notificationSearch = (link: NotificationLink): URLSearchParams => {
  const params = new URLSearchParams({ panel: link.panel });
  if (link.threadId) {
    params.set('thread', link.threadId);
  }

  if (link.reviewId) {
    params.set('review', link.reviewId);
  }

  if (link.branch) {
    params.set('branch', link.branch);
  }

  return params;
};
