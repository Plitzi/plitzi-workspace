import type { PageType } from '@plitzi/sdk-shared/navigation';

/** What each type of page is called in a message: "the 404 page is …". A leaf, read by the checks and the linter. */
export const PAGE_TYPE_NAMES: Readonly<Record<PageType, string>> = {
  page: 'page',
  notFound: '404 page',
  maintenance: 'maintenance page',
  unavailable: 'unavailable page'
};
