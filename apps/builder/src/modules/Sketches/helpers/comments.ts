import { isCommentPending } from '@plitzi/sdk-shared/comments';

import type { CommentThread } from '@plitzi/sdk-shared/comments';

/** How many of a sketch's comment threads wait on someone, by page and by layer or object: its pins. */
export const waitingOn = (
  threads: readonly CommentThread[],
  sketchId: string
): ReadonlyMap<string, ReadonlyMap<string, number>> => {
  const byPage = new Map<string, Map<string, number>>();
  for (const thread of threads) {
    if (thread.sketchId !== sketchId || !isCommentPending(thread.status)) {
      continue;
    }

    const page = byPage.get(thread.pageId) ?? new Map<string, number>();
    page.set(thread.elementId, (page.get(thread.elementId) ?? 0) + 1);
    byPage.set(thread.pageId, page);
  }

  return byPage;
};
