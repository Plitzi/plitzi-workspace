import { createContext } from 'react';

import { foldersUnder } from './protection';

import type { Element, PageFolder } from '@plitzi/sdk-shared';
import type { TSpaceIssues } from '@plitzi/sdk-shared/network';

/** What a page or a layout holds that its linter says: how many, and whether any of them blocks publishing. */
export type PageIssues = { count: number; broken: boolean };

/**
 * The saved space's errors and warnings, by the page or layout each is on: its element's root (`rootId`, a page's own
 * id for the page itself). What concerns the space as a whole, or an element of a component, is on no page: the
 * header says those.
 */
export const issuesByPage = (
  issues: TSpaceIssues | undefined,
  flat: Readonly<Record<string, Element>>
): ReadonlyMap<string, PageIssues> => {
  const byPage = new Map<string, PageIssues>();
  const add = (elementId: string | null, broken: boolean) => {
    if (elementId === null || !Object.hasOwn(flat, elementId)) {
      return;
    }

    const page = flat[elementId].definition.rootId;
    const known = byPage.get(page) ?? { count: 0, broken: false };
    byPage.set(page, { count: known.count + 1, broken: known.broken || broken });
  };
  issues?.errors.forEach(issue => add(issue.elementId, true));
  issues?.warnings.forEach(issue => add(issue.elementId, false));

  return byPage;
};

/** The issues of each page, by its id, for the rows of the Pages panel. */
export const PageIssuesContext = createContext<ReadonlyMap<string, PageIssues>>(new Map());
PageIssuesContext.displayName = 'PageIssuesContext';

/**
 * What the pages and layouts in a folder — at any depth — hold, summed: said on the folder's row, so a closed folder
 * never hides a page warned of.
 */
export const folderIssues = (
  id: string,
  pageFolders: readonly PageFolder[],
  elements: readonly Element[],
  byPage: ReadonlyMap<string, PageIssues>
): PageIssues => {
  const folders = foldersUnder(id, pageFolders);

  return elements
    .filter(element => folders.has(typeof element.attributes.folder === 'string' ? element.attributes.folder : ''))
    .reduce<PageIssues>(
      (sum, element) => {
        const own = byPage.get(element.id);

        return own ? { count: sum.count + own.count, broken: sum.broken || own.broken } : sum;
      },
      { count: 0, broken: false }
    );
};
