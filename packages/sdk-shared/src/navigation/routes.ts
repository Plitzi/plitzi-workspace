import { matchPath } from './matchPath';
import { pageTypeOf } from './pageTypes';
import { pageWithheldOf } from '../schema/pageAccess';
import { pageAudienceOf, pageServedFor } from '../tenants/pageTenant';

import type { PathMatch } from './matchPath';
import type { PageTenant } from '../tenants/pageTenant';
import type { Element, PageFolder, RouteParams, Schema } from '../types';

export type NavigationAction = 'accessDenied' | 'normal' | 'redirect' | 'notFound';

export type NavigationAccessLevel = 'public' | 'authenticated';

export type Path = {
  accessLevel?: NavigationAccessLevel;
  enabled?: boolean;
  hasAccess: boolean;
  isRaw: boolean;
  pageId: string;
  path: string;
  unauthorizedBehaviour?: NavigationAction;
  unauthorizedPageRedirect?: string;
  /**
   * A path of the space's "not found" page — a page of type `notFound`, the page of every address under its folder that
   * no other page answers — sent with status 404. Not every path ending in `*`: `update/*` is a page of its own that
   * answers a whole subtree.
   */
  notFound?: true;
  /** Whom the page is served to, in a space that serves tenants (`pageAudienceOf`): nothing for a page served at both. */
  tenant?: PageTenant;
};

type PageAttributes = {
  slug?: string;
  folder: string;
  default: boolean;
};

/**
 * Does this name another origin, rather than somewhere in this space?
 *
 * Deliberately narrow: `//host` and a bare `host.com` are NOT absolute here. The first is protocol-relative and
 * reads as a path to anybody skimming, and the second is indistinguishable from a page slug — treating either as
 * external would turn a typo into an off-site redirect.
 */
export const isAbsoluteUrl = (url: string): boolean => /^https?:\/\//i.test(url);

/**
 * The route of a place's 404 page (`pageType: 'notFound'`) under its folder: every address there no other page answers.
 * The router's own pattern, never a slug an author writes.
 */
export const NOT_FOUND_ROUTE = '*';

/**
 * Is this a destination outside this space — either already absolute, or a token that will resolve to one?
 *
 * The token half matters because the address of an off-site sign-in differs per environment, so a space writes it
 * as `{{authUrl}}/` and not as a host. Page ATTRIBUTES are never interpolated (only a step's params are), so the
 * token is still there when the route table is built — and running it through the page resolver turned
 * `{{authUrl}}/` into `/{{authUrl}}`, a path inside this space, before anything had a chance to resolve it.
 */
const isOffSite = (url: string): boolean => isAbsoluteUrl(url) || url.includes('{{');

/**
 * A run of slashes is one: a slug or folder written with one too many would otherwise build `//play`, which is a
 * protocol-relative URL and quietly navigates nowhere.
 */
const collapseSlashes = (path: string) => path.replaceAll(/\/+/g, '/');

/**
 * A route-table key: every `{{param}}` becomes the router's `:param`, which only the table reads. Every one — a slug
 * with two (`blog/{{year}}/{{slug}}`) kept its second as literal text, and no address could ever match the page.
 */
const routePattern = (path: string): string => collapseSlashes(path.replace(/{{([a-zA-Z0-9-_:*/]+)}}/gi, ':$1'));

/**
 * The folders by id, one index per list: a link and every page's route ask for their folder's path, and each made it
 * again — a copy of the index for every folder in it.
 */
const folderIndexes = new WeakMap<PageFolder[], Record<string, PageFolder>>();

const foldersById = (pageFolders: PageFolder[]): Record<string, PageFolder> => {
  const known = folderIndexes.get(pageFolders);
  if (known) {
    return known;
  }

  const index = Object.fromEntries(pageFolders.map(pageFolder => [pageFolder.id, pageFolder]));
  folderIndexes.set(pageFolders, index);

  return index;
};

/** The folders' slugs down to one, joined — each once: folders inside each other in a circle are walked no further. */
const folderSlugPath = (pageFolders: Record<string, PageFolder | undefined>, pageFolderId: string): string => {
  const slugs: string[] = [];
  const seen = new Set<string>();
  for (let folder = pageFolders[pageFolderId]; folder && !seen.has(folder.id);) {
    seen.add(folder.id);
    slugs.unshift(folder.slug);
    folder = folder.parentId ? pageFolders[folder.parentId] : undefined;
  }

  return slugs.join('/');
};

/** The address a folder gives its pages, its parents' first: where its index — the page in it with no slug — answers. */
const pageFolderPath = (pageFolders: PageFolder[], folderId: string): string =>
  collapseSlashes(`/${folderSlugPath(foldersById(pageFolders), folderId)}`);

function getPageFullPath(
  pages: Record<string, Element>,
  pageFolders: PageFolder[],
  pageId: string,
  asString: true
): string;
function getPageFullPath(
  pages: Record<string, Element>,
  pageFolders: PageFolder[],
  pageId: string,
  asString?: false
): Record<string, string>;
function getPageFullPath(
  pages: Record<string, Element>,
  pageFolders: PageFolder[],
  pageId: string,
  asString: boolean = false
): string | Record<string, string> {
  // A page id never starts with a slash, but a habit writes the page's path, `/play`, where its id goes.
  const id = pageId.replace(/^\/+/, '');
  const attributes = ((pages[id] as Element | undefined)?.attributes ?? {
    slug: id,
    folder: '',
    default: false
  }) as PageAttributes;
  const { folder: folderId, default: defaultPage } = attributes;
  // A 404 page answers its folder's addresses nobody else does, whatever its slug says: its type is what it is.
  const pageSlug = pageTypeOf(attributes) === 'notFound' ? NOT_FOUND_ROUTE : (attributes.slug ?? '');
  if (defaultPage && !asString) {
    return { '/': pageId, [`/${pageId}`]: pageId }; // '*': pageId
  }

  if (defaultPage && asString) {
    return '/';
  }

  if (!folderId && !asString) {
    return { [routePattern(`/${pageSlug}`)]: pageId, [routePattern(`/${pageId}`)]: pageId };
  }

  if (!folderId && asString) {
    return collapseSlashes(`/${pageSlug}`);
  }

  const pageFolder = pageFolders.find((pageFolder: PageFolder) => pageFolder.id === folderId);
  if (!pageFolder) {
    return asString
      ? collapseSlashes(`/${pageSlug}`)
      : { [routePattern(`/${pageSlug}`)]: pageId, [routePattern(`/${pageId}`)]: pageId };
  }

  const pageFoldersObj = foldersById(pageFolders);
  // An empty slug is the folder's own address, as it is the space's at the top level: `/analytics` is the page with no
  // slug inside the `analytics` folder, the way `/` is the page with none outside any.
  const path = [folderSlugPath(pageFoldersObj, folderId), pageSlug].filter(Boolean).join('/');
  if (asString) {
    return collapseSlashes(`/${path}`);
  }

  return { [routePattern(`/${path}`)]: pageId, [routePattern(`/${pageId}`)]: pageId };
}

/**
 * The address a page is known by when it was asked at `path` (without a tenant's): the one a link to it resolves to and
 * the sitemap lists. A page answers at `/<its id>` too, and a search engine told each address is its own page keeps two
 * of them. A page whose address takes parameters, and one drawn in another's place, are known by what was asked.
 */
const pageAddress = (schema: Pick<Schema, 'flat' | 'pageFolders'>, pageId: string, path: string): string => {
  const page = schema.flat[pageId] as Element | undefined;
  if (!page || pageTypeOf(page.attributes) !== 'page') {
    return path;
  }

  const own = getPageFullPath(schema.flat, schema.pageFolders, pageId, true);

  return own.includes('*') || getSlugParams(own).length > 0 ? path : own;
};

/**
 * Where a navigation to `target` goes: a page id resolves to that page's full path — its folders' slugs before its own,
 * exactly what a link to it resolves to — and anything else (a path, a slug) is taken as the path it already is.
 *
 * The router's navigation and a link used to disagree about a page in a folder: the link went to `/account/security`,
 * a flow's `navigate` to `/security`, and to the home page for a folder's index — whose own slug is empty.
 */
const navigationTarget = (pages: Record<string, Element>, pageFolders: PageFolder[], target: string): string => {
  // A section of a page — `home#plans` — goes to that page, and the fragment comes along for the router to scroll to.
  const fragmentAt = target.indexOf('#');
  if (fragmentAt > 0) {
    return `${navigationTarget(pages, pageFolders, target.slice(0, fragmentAt))}${target.slice(fragmentAt)}`;
  }

  const page = pages[target] as Element | undefined;
  if (!page) {
    return target;
  }

  const { slug, default: isHome } = page.attributes as { slug?: unknown; default?: boolean };
  if (typeof slug === 'string') {
    return getPageFullPath(pages, pageFolders, target, true);
  }

  return isHome ? '/' : `/${target}`;
};

const isPageAuthored = (accessLevel?: NavigationAccessLevel, authenticated?: boolean, previewMode: boolean = true) => {
  if (!accessLevel || !previewMode || typeof authenticated === 'undefined') {
    return true;
  }

  if (authenticated && accessLevel === 'authenticated') {
    return true;
  }

  if (!authenticated && accessLevel === 'public') {
    return true;
  }

  if (authenticated && accessLevel === 'public') {
    return false;
  }

  return !accessLevel;
};

/**
 * The space's routes, as its router reads them: relative to where the router is mounted. A space served under a path
 * — a tenant's, `/acme` — is the router's `basename`, never part of a route: `useLocation` answers inside
 * it, and a route carrying it too matched nothing (its home was the router's 404).
 *
 * `underTenant` says where the request is: under a tenant (`true`) or at the space's own address (`false`). Only the
 * pages served there are routes (`pageServedFor`), so the product's home and a tenant's home can both be `/` and
 * each address draws its own. Left out, every page is a route — the builder's canvas, which opens any page by its id.
 */
const getPaths = (
  pages: Record<string, Element> = {},
  pageFolders: PageFolder[] = [],
  authenticated?: boolean,
  previewMode: boolean = true,
  underTenant?: boolean
) => {
  const paths = Object.keys(pages)
    .reduce<Path[]>((acum, pageId) => {
      const {
        attributes: { accessLevel, enabled = true, unauthorizedBehaviour }
      } = pages[pageId];
      if (underTenant !== undefined && !pageServedFor(pages[pageId].attributes, underTenant, pageFolders)) {
        return acum;
      }

      const tenant = pageAudienceOf(pages[pageId].attributes, pageFolders);
      // Typed here rather than asserted at every use: an element's attributes are an open bag, and this one is
      // either a page id or a URL — a string in both cases.
      let unauthorizedPageRedirect = pages[pageId].attributes.unauthorizedPageRedirect as string | undefined;

      if (!enabled && previewMode) {
        return acum;
      }

      // The maintenance page is no page to visit: drawn at every address while the space is under maintenance (in
      // place of the page asked), and at none of its own while it is open. The builder's canvas still opens it.
      const type = pageTypeOf(pages[pageId].attributes);
      // Nor the unavailable page: drawn in the place of the page asked, at its address, when the space cannot serve it.
      if (previewMode && (type === 'maintenance' || type === 'unavailable')) {
        return acum;
      }

      /**
       * A page id, resolved to its path — unless it points off-site, which is left exactly as written.
       *
       * A space does not have to keep its sign-in inside itself. Pointing this at another origin is how a space
       * says "whoever is not signed in belongs over there", which is what one shared sign-in screen for a whole
       * platform requires — and, later, what an identity provider requires. Run through `getPageFullPath`, such a
       * URL comes back as `/https:/auth.example.com`, a path inside this space that does not exist.
       */
      if (unauthorizedPageRedirect) {
        unauthorizedPageRedirect = isOffSite(unauthorizedPageRedirect)
          ? unauthorizedPageRedirect
          : getPageFullPath(pages, pageFolders, unauthorizedPageRedirect, true);
      }

      const subPaths = getPageFullPath(pages, pageFolders, pageId);
      const notFound = type === 'notFound';
      const subPathsParsed = Object.keys(subPaths).map(subPath => {
        return {
          pageId,
          path: subPath.replaceAll('//', '/'),
          accessLevel,
          enabled,
          isRaw: `/${pageId}` === subPath,
          unauthorizedBehaviour,
          unauthorizedPageRedirect,
          // A page the server withheld from a signed-out visitor sends them where it says signing in is — the same
          // way a page for signed-in visitors does — rather than drawing its refusal in place.
          hasAccess:
            isPageAuthored(accessLevel as NavigationAccessLevel, authenticated, previewMode) &&
            !(
              pageWithheldOf(pages[pageId].attributes) === 'unauthenticated' &&
              unauthorizedBehaviour === 'redirect' &&
              Boolean(unauthorizedPageRedirect)
            ),
          ...(notFound ? { notFound: true } : {}),
          ...(tenant ? { tenant } : {})
        } as Path;
      });

      return [...acum, ...subPathsParsed] as Path[];
    }, [])
    .sort((pathA: Path, pathB: Path) => {
      // A "not found" page answers only what nothing else does: after every other page — `/*` matches `/` too — and,
      // by the order below (`*` sorts under any slug), the deepest folder's before the space's.
      if (Boolean(pathA.notFound) !== Boolean(pathB.notFound)) {
        return pathA.notFound ? 1 : -1;
      }

      if (pathA.path === pathB.path) {
        // A page for this audience before one every address shares: a tenant's own sign-in over the shared one.
        if (Boolean(pathA.tenant) !== Boolean(pathB.tenant)) {
          return pathA.tenant ? -1 : 1;
        }

        return pathA.accessLevel === 'authenticated' ? -1 : 1;
      }

      return pathA.path > pathB.path ? -1 : 1;
    });

  return paths;
};

type Candidate = { matchResult: PathMatch; path: Path; pageId: string };

const candidatesAt = (paths: Path[], pathName: string): Candidate[] =>
  paths.flatMap(path => {
    const matchResult = matchPath({ path: path.path, end: path.path !== '*' }, pathName);

    return matchResult ? [{ matchResult, path, pageId: path.pageId }] : [];
  });

/** The best match among some candidates: one this visitor may see, else one they may not — a possible redirect. */
const bestOf = (among: Candidate[], authenticated: boolean): Candidate | undefined =>
  among.find(
    ({ path: { accessLevel } }) =>
      (accessLevel === 'authenticated' && authenticated) || (accessLevel === 'public' && !authenticated) || !accessLevel
  ) ??
  among.find(
    ({ path: { accessLevel } }) =>
      (accessLevel === 'authenticated' && !authenticated) || (accessLevel === 'public' && authenticated)
  );

/** What answers among an address's candidates: a "not found" page only where no other page does at all. */
const answeredBy = (candidates: Candidate[], authenticated: boolean): Candidate | undefined =>
  bestOf(
    candidates.filter(({ path }) => !path.notFound),
    authenticated
  ) ??
  bestOf(
    candidates.filter(({ path }) => path.notFound),
    authenticated
  );

/** Where a page sends a visitor it is not for — nothing for one who may see it, or a page that sends nobody on. */
const sendsTo = ({ hasAccess, unauthorizedBehaviour, unauthorizedPageRedirect }: Path): string | undefined =>
  !hasAccess && unauthorizedBehaviour === 'redirect' && unauthorizedPageRedirect ? unauthorizedPageRedirect : undefined;

/**
 * Whether the redirects from a page come back round to one of its own: two pages for members that send a guest to each
 * other, or one that sends them to itself. Followed, the browser went round until it gave up, the address growing at
 * each turn by the `redirect` it carried.
 */
const goesRound = (paths: Path[], from: Candidate, authenticated: boolean): boolean => {
  const seen = new Set([from.pageId]);
  for (let target = sendsTo(from.path); target !== undefined && !isOffSite(target);) {
    const next = answeredBy(candidatesAt(paths, target), authenticated);
    if (!next) {
      return false;
    }

    if (seen.has(next.pageId) && sendsTo(next.path) !== undefined) {
      return true;
    }

    seen.add(next.pageId);
    target = sendsTo(next.path);
  }

  return false;
};

const matchRoutePath = (
  paths: Path[],
  pathName: string,
  authenticated: boolean
): {
  action: { type: 'authenticated' | 'accessDenied' | 'redirect' | 'notFound' | 'normal'; path?: string };
  pathMatch?: PathMatch;
  pageId?: string;
  /** The page that sends this visitor elsewhere, for a `redirect`: what its address was, before it redirected. */
  redirectedFrom?: string;
} => {
  if (!pathName) {
    return { action: { type: 'accessDenied', path: undefined }, pathMatch: undefined };
  }

  const candidates = candidatesAt(paths, pathName);
  const possibleCandidate = answeredBy(candidates, authenticated);
  if (!possibleCandidate) {
    return { action: { type: 'notFound', path: undefined }, pathMatch: undefined };
  }

  const {
    pageId,
    matchResult,
    path: { hasAccess, unauthorizedBehaviour, notFound }
  } = possibleCandidate;
  const target = sendsTo(possibleCandidate.path);
  if (target !== undefined && !goesRound(paths, possibleCandidate, authenticated)) {
    return {
      action: { type: 'redirect', path: target },
      pathMatch: undefined,
      redirectedFrom: pageId
    };
  }

  // A page that answers as if it did not exist, to whoever it is not for: what a path no page answers gets — the
  // space's own "not found" page when it declares one.
  if (!hasAccess && unauthorizedBehaviour === 'notFound') {
    const instead = bestOf(
      candidates.filter(({ path }) => path.notFound),
      authenticated
    );

    return instead
      ? { action: { type: 'notFound', path: undefined }, pathMatch: instead.matchResult, pageId: instead.pageId }
      : { action: { type: 'notFound', path: undefined }, pathMatch: undefined };
  }

  // The space's "not found" page answers with its status, whichever of its addresses was asked for.
  if (hasAccess) {
    return { action: { type: notFound ? 'notFound' : 'normal', path: undefined }, pathMatch: matchResult, pageId };
  }

  return { action: { type: 'accessDenied', path: undefined }, pathMatch: undefined };
};

/** The space's "not found" page for an address — its deepest folder's, or the space's — when it declares one. */
const notFoundPageFor = (paths: Path[], pathName: string): string | undefined =>
  paths.find(path => path.hasAccess && path.notFound && matchPath({ path: path.path, end: true }, pathName))?.pageId;

const getRouteParams = (path: string) => {
  if (!path || typeof path !== 'string') {
    return [];
  }

  const params = path.match(/:[a-zA-Z0-9-_:*]+/gim) || [];

  return params.map(param => param.replace(':', ''));
};

/** The params a page's slug declares, in either spelling a slug accepts: `post/{{slug}}` and `:spaceId/update`. */
const getSlugParams = (slug: string): string[] => getRouteParams(routePattern(slug));

/**
 * The home a page made the home replaces: the page that is the home of its site. A space has one home; one serving
 * tenants, one for each of its sites — the product's, at its own address, and a tenant's (`pageAudienceOf`) — so
 * making a tenant's page its home leaves the product's where it is. Nothing when its site has no home yet, or when it
 * is the home already.
 */
const homeReplacedBy = (schema: Pick<Schema, 'flat' | 'pages' | 'pageFolders'>, pageId: string): string | undefined => {
  const page = schema.flat[pageId] as Element | undefined;
  if (!page) {
    return undefined;
  }

  const site = pageAudienceOf(page.attributes, schema.pageFolders);

  return schema.pages.find(id => {
    const other = schema.flat[id] as Element | undefined;

    return (
      id !== pageId &&
      other?.attributes.default === true &&
      pageAudienceOf(other.attributes, schema.pageFolders) === site
    );
  });
};

export {
  getPageFullPath,
  homeReplacedBy,
  getPaths,
  matchRoutePath,
  notFoundPageFor,
  isPageAuthored,
  getRouteParams,
  getSlugParams,
  navigationTarget,
  pageAddress,
  pageFolderPath,
  routePattern
};

/** The params a page is read with: those of its address, and an empty one for each its own path names and has not. */
export const routeParamsOf = (
  paths: readonly Path[],
  pageId: string | undefined,
  match?: Pick<PathMatch, 'params'>
): RouteParams => {
  const own = paths.find(path => path.pageId === pageId && !path.isRaw);

  return {
    ...Object.fromEntries((own ? getRouteParams(own.path) : []).map(param => [param, ''])),
    ...match?.params
  };
};

export type PageChoice = { key: string; label: string; defaultPage: boolean };

/** The pages a person chooses one from — a link's, a step's that goes to one — by their names, in the space's order. */
export const pageChoices = (
  pages: Readonly<Record<string, Pick<Element, 'attributes'> | undefined>>,
  pageIds: readonly string[]
): PageChoice[] =>
  pageIds.flatMap(key => {
    const attributes = pages[key]?.attributes;

    return attributes
      ? [
          {
            key,
            label: typeof attributes.name === 'string' ? attributes.name : key,
            defaultPage: attributes.default === true
          }
        ]
      : [];
  });
