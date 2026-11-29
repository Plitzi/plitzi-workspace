import { getPaths, matchRoutePath } from '@plitzi/sdk-shared/navigation';

import type { Element, Schema, SSRUser } from '@plitzi/sdk-shared';

export type RscPageMatch = {
  pageId: string;
  routeParams: Record<string, string | undefined>;
};

/**
 * Which page of the schema a URL addresses, matched with the same matcher the client router uses — so the element
 * set and the route params a read resolves against are the ones the browser will see.
 *
 * Its own function because two callers need the answer: the read itself, and the page render deciding beforehand
 * whether there is anything on this page worth asking an adapter for. `undefined` when the URL matches no page,
 * which is also nothing to resolve.
 */
type RoutePaths = ReturnType<typeof getPaths>;

/**
 * The schema's routes, for a visitor signed out and one signed in, under a business or not — made once per schema object, which the adapters
 * hand every render until the space changes (and a visitor's withheld copy is one per group): every page's route was
 * worked out again on every render to match one address against them.
 */
const routes = new WeakMap<Schema, Map<string, RoutePaths>>();

const routesOf = (schema: Schema, signedIn: boolean, underTenant: boolean): RoutePaths => {
  const known = routes.get(schema) ?? new Map<string, RoutePaths>();
  routes.set(schema, known);
  const key = `${String(signedIn)}|${String(underTenant)}`;
  const kept = known.get(key);
  if (kept) {
    return kept;
  }

  const pages = schema.pages.reduce<Record<string, Element>>((acum, pageId) => {
    const page = schema.flat[pageId] as Element | undefined;
    if (page) {
      acum[pageId] = page;
    }

    return acum;
  }, {});
  // Only the pages of the site asked for: a business's under one, the product's at the space's own address.
  const made = getPaths(pages, schema.pageFolders, signedIn, true, underTenant);
  known.set(key, made);

  return made;
};

export const matchRscPage = (
  schema: Schema,
  path: string,
  user: SSRUser | undefined,
  underTenant: boolean
): RscPageMatch | undefined => {
  const { pageId, pathMatch } = matchRoutePath(routesOf(schema, !!user, underTenant), path, !!user);
  if (!pageId) {
    return undefined;
  }

  return { pageId, routeParams: pathMatch?.params ?? {} };
};
