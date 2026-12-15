import { lintSketchPage } from '@plitzi/sdk-authoring';

import type { SketchSpace } from '@plitzi/sdk-authoring';
import type { Sketch, SketchIssue, SketchPage } from '@plitzi/sdk-shared/sketch';

/**
 * What reads wrong on each page, after a write: the pages written linted whole — as the server reads a sketch — and
 * the pages deleted dropped, the rest as they were. Never what the write answered alone: `applySketchOperations` says
 * only what is wrong where it touched, so a page took the problems of the one layer just written for all of its own,
 * and every other layer's dot and its "to look at" went.
 */
export const pagesLinted = (
  previous: Readonly<Record<string, SketchIssue[]>>,
  state: { sketch: Sketch; pages: Readonly<Record<string, SketchPage>> },
  written: readonly string[],
  deleted: readonly string[],
  space: SketchSpace,
  pictures: ReadonlySet<string>
): Record<string, SketchIssue[]> => {
  const next: Record<string, SketchIssue[]> = Object.fromEntries(
    Object.entries(previous).filter(([pageId]) => !deleted.includes(pageId))
  );
  for (const pageId of written) {
    if (Object.hasOwn(state.pages, pageId)) {
      next[pageId] = lintSketchPage(state.pages[pageId], state.sketch, space, pictures);
    }
  }

  return next;
};
