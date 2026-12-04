import { TENANT_SLUG } from './contract';
import { getPageFullPath } from '../navigation/routes';

import type { Element, PageFolder } from '../types';

/**
 * Addresses the server answers itself, before any page — its sign-in (`/auth`), a space's functions (`/fn`), its
 * health, an agent's endpoint, uploads and plugins' files: no page declares them, and a tenant named so would hide
 * them, or never be reached.
 */
export const SERVER_SEGMENTS: readonly string[] = [
  'auth',
  'fn',
  'health',
  'mcp',
  'oauth',
  'api',
  'plugins',
  'uploads',
  'img',
  'assets'
];

/**
 * The first segment of every address the space answers itself: each page's, as the router reads it (its folders'
 * slugs, then its own — and its id, which the router answers too), and the server's own. A tenant reached by its
 * path is named by that segment before any page is, so none may be named after one: the route it took would be a
 * 404 for everybody while the tenant waits, and the tenant's for good once served.
 */
export const routeSegmentsOf = (space: {
  flat: Record<string, Element>;
  pages: readonly string[];
  pageFolders?: PageFolder[];
}): Set<string> => {
  const pages = Object.fromEntries(
    space.pages.flatMap(id => (Object.hasOwn(space.flat, id) ? [[id, space.flat[id]] as const] : []))
  );
  const segments = new Set(SERVER_SEGMENTS);
  for (const id of Object.keys(pages)) {
    for (const path of Object.keys(getPageFullPath(pages, space.pageFolders ?? [], id))) {
      const first = path
        .split('/')
        .find(segment => segment !== '')
        ?.toLowerCase();
      if (first !== undefined && TENANT_SLUG.test(first)) {
        segments.add(first);
      }
    }
  }

  return segments;
};
