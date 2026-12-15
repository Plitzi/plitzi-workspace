import type { CommentThread } from '@plitzi/sdk-shared/comments';
import type { SketchPage } from '@plitzi/sdk-shared/sketch';

/**
 * The threads on a page's layers and objects — on one of them, when it is given — grouped by what they are on, in the
 * page's order of threads (the latest touched first). A thread on what the page no longer has is left to the Comments
 * panel, which says it is gone.
 */
export const threadsOn = (
  threads: readonly CommentThread[],
  page: Pick<SketchPage, 'id' | 'sketchId'> & { nodes: Readonly<Record<string, unknown>> },
  nodeId?: string
): { nodeId: string; threads: CommentThread[] }[] => {
  const groups = new Map<string, CommentThread[]>();
  for (const thread of threads) {
    const on = thread.elementId;
    if (
      thread.sketchId !== page.sketchId ||
      thread.pageId !== page.id ||
      !Object.hasOwn(page.nodes, on) ||
      (nodeId !== undefined && on !== nodeId)
    ) {
      continue;
    }

    groups.set(on, [...(groups.get(on) ?? []), thread]);
  }

  return [...groups].map(([on, here]) => ({ nodeId: on, threads: here }));
};
