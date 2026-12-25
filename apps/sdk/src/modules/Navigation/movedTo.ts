import { openedByIdAlone, redirectFor } from '@plitzi/sdk-shared/navigation';

import type { RedirectAnswer, RedirectingSpace } from '@plitzi/sdk-shared/navigation';

/**
 * Where an address of the space goes on to, by its redirects, with the section it asked for unless the redirect says one
 * of its own — as a browser keeps it through a redirect of the server's.
 */
export const movedTo = (space: RedirectingSpace, target: string, underTenant: boolean): RedirectAnswer | undefined => {
  const [address = '', section] = target.split('#', 2);
  const at = address.indexOf('?');
  const answer = redirectFor(space, (at === -1 ? address : address.slice(0, at)) || '/', {
    search: at === -1 ? '' : address.slice(at),
    underTenant
  });

  return answer && section && !answer.location.includes('#')
    ? { ...answer, location: `${answer.location}#${section}` }
    : answer;
};

/** Whether a space with redirects is asked for them before the page an address opened: one opened by its id alone. */
export const redirectsFirst = (
  space: RedirectingSpace | undefined,
  path: string,
  pageId: string | undefined,
  underTenant: boolean
): boolean => space !== undefined && openedByIdAlone(space, path, pageId, underTenant);
