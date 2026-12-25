import { createContext } from 'react';

import type { SpaceRedirect } from '@plitzi/sdk-shared';

/** The redirects that bring visitors to each page, by its id, for the rows of the Pages panel. */
export const PageRedirectsContext = createContext<ReadonlyMap<string, readonly SpaceRedirect[]>>(new Map());
PageRedirectsContext.displayName = 'PageRedirectsContext';

/** How many addresses a mark names before it counts the rest. */
const NAMED = 3;

const addressesOf = (redirects: readonly SpaceRedirect[]): string => {
  const named = redirects.slice(0, NAMED).map(({ from }) => from);
  const rest = redirects.length - named.length;

  return `${named.join(', ')}${rest > 0 ? ` and ${String(rest)} more` : ''}`;
};

/** What a page's redirects mark says, and that it opens them. */
export const redirectsSaid = (redirects: readonly SpaceRedirect[]): string =>
  `Receives redirects from ${addressesOf(redirects)}. See the space’s redirects`;

/** What deleting a page takes with it: its links, and those of the old addresses that lead to it. */
export const removalWords = (redirects: readonly SpaceRedirect[] = []): string =>
  redirects.length === 0
    ? 'Its content goes with it, and links to it will stop working.'
    : `Its content goes with it, and links to it will stop working. So will the ${redirects.length === 1 ? 'redirect' : 'redirects'} from ${addressesOf(redirects)}, until you send ${redirects.length === 1 ? 'it' : 'them'} to another page in Settings, under Redirects.`;
