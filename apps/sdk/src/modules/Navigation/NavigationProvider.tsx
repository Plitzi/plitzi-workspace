import { useCallback, use, useMemo, useRef, useEffect, useLayoutEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate, useNavigationType } from 'react-router-dom';

import { useStoreById } from '@plitzi/nexus/react';
import { AuthContext } from '@plitzi/sdk-auth';
import {
  useNavigation,
  getPaths,
  matchRoutePath,
  routeParamsOf,
  notFoundPageFor,
  scrollToSection,
  useScrollToHash
} from '@plitzi/sdk-navigation';
import { resolveVariables } from '@plitzi/sdk-shared/dataSource';
import { pConsole } from '@plitzi/sdk-shared/devTools';
import { flagValues, passesFlagGate, resolveFlags, flagUserFrom } from '@plitzi/sdk-shared/flags';
import { useRolloutBuckets } from '@plitzi/sdk-shared/flags/react';
import { sectionScrollOf, sectionScrollState, get } from '@plitzi/sdk-shared/helpers';
import { processTwig } from '@plitzi/sdk-shared/helpers/twigWrapper';
import { useStableValue } from '@plitzi/sdk-shared/hooks';
import { isAbsoluteUrl, maintenancePageOf, navigationTarget, unavailablePageOf } from '@plitzi/sdk-shared/navigation';
import { NetworkContext } from '@plitzi/sdk-shared/network/react';
import { pageWithheldOf } from '@plitzi/sdk-shared/schema';
import { currentRscLocation, refreshRsc } from '@plitzi/sdk-shared/server';
import { useSdkStore, useSdkStoreSync, useRenderSettings } from '@plitzi/sdk-shared/store';

import { movedTo, redirectsFirst } from './movedTo';
import { currentUrl, offSiteTarget, returnTo, withRedirect } from './redirects';
import { forgetServerAsked, markServerAsked, serverAsked } from './serverAsked';
import useMaintenanceReload from './useMaintenanceReload';
import useScrollOnNavigation from './useScrollOnNavigation';
import { browserHost, moveDrawn } from './viewTransition';
import { SpacePartsContext } from '../Network/spaceParts';

import type { RedirectedAs } from './redirects';
import type { SpaceParts } from '../Network/spaceParts';
import type { CommonState, Element, NavigateHow, NavigationStatus, PageFolder } from '@plitzi/sdk-shared';
import type { SectionScroll } from '@plitzi/sdk-shared/helpers';
import type { RedirectAnswer, RedirectingSpace } from '@plitzi/sdk-shared/navigation';
import type { ReactNode } from 'react';
import type { Location, NavigateFunction, NavigationType, PathMatch } from 'react-router-dom';

export type NavigationProviderProps = {
  children: ReactNode;
  currentPageId?: string;
};

/** What the router says of the address — absent in a widget render, which has no router to ask. */
type RouterState = { location: Location; navigationType: NavigationType; navigate: NavigateFunction };

/** How long a navigation waits for the destination's data before going anyway. */
const PREFETCH_TIMEOUT_MS = 1500;

const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

/**
 * How long a navigation waits for the parts of the space its page needs (`spaceParts`) before it loads the address
 * from the server instead: a part is one small file, and past this the network is not going to bring it soon.
 */
const PARTS_TIMEOUT_MS = 10_000;

/** Whether `target` is a section of the page at `here`: the two differ in the target's `#fragment` and nothing else. */
const isSectionOf = (target: string, here: string): boolean => {
  const [address, section] = target.split('#', 2);
  const place = (url: string): string => {
    const [path, search = ''] = url.split('?', 2);

    return `${path.replace(/\/+$/, '')}?${search}`;
  };

  return Boolean(section) && place(address) === place(here);
};

/** A page the document keeps from its visitor: withheld, drawn as a refusal, until the server is asked again. */
const keptFromVisitor = (page: Element | undefined): boolean => pageWithheldOf(page?.attributes) !== undefined;

/** A target's path alone, as a route is matched: no query, no fragment. */
const pathOf = (target: string): string => target.split(/[?#]/, 1)[0] || '/';

type RoutePaths = ReturnType<typeof getPaths>;

/**
 * The space's routes, kept per page definitions object (one per schema, `SchemaContextProvider`) and per how they are
 * read: the page server draws every request of a space from the same schema, and built them all again each time to
 * match one address.
 */
const routesByPages = new WeakMap<
  Record<string, Element>,
  Map<string, { pageFolders: PageFolder[] | undefined; paths: RoutePaths }>
>();

const routesOf = (
  pages: Record<string, Element>,
  pageFolders: PageFolder[] | undefined,
  authenticated: boolean | undefined,
  previewMode: boolean,
  underTenant: boolean
): RoutePaths => {
  const kept =
    routesByPages.get(pages) ?? new Map<string, { pageFolders: PageFolder[] | undefined; paths: RoutePaths }>();
  routesByPages.set(pages, kept);
  const read = `${String(authenticated)}|${String(previewMode)}|${String(underTenant)}`;
  const known = kept.get(read);
  if (known && known.pageFolders === pageFolders) {
    return known.paths;
  }

  // Only the pages of the site asked for: a tenant's under one, the product's at the space's own address.
  const paths = getPaths(pages, pageFolders, authenticated, previewMode, underTenant);
  kept.set(read, { pageFolders, paths });

  return paths;
};

const NavigationCore = ({
  children,
  currentPageId: currentPageIdProp,
  router
}: NavigationProviderProps & { router?: RouterState }) => {
  const { server } = use(NetworkContext);
  // The root store, for the prefetch below: `refreshRsc` writes what it fetched where every element reads it.
  const store = useStoreById<CommonState>();
  const { renderMode, previewMode, environment, builder, enclosed } = useRenderSettings();
  // The visitor's places in the gradual rollouts, the same the `flags` source resolves with (`useRolloutBuckets`).
  const rollout = useRolloutBuckets();
  const [
    [pageFolders, pageDefinitions, schemaVariables, schemaFlags, flagOverrides, maintenance, unavailable, redirects]
  ] = useSdkStore([
    'schema.pageFolders',
    'pageDefinitions',
    'schema.variables',
    'schema.flags',
    'flags.overrides',
    'render.maintenance',
    'render.unavailable',
    'schema.settings.redirects'
  ]);
  // Written by reference during the SSR render and read back by the server to shape the response; undefined in the
  // browser, where the page has already been sent.
  const ssrResult = server.ssr?.renderResult;
  /**
   * The ROUTER's location, not the window's — for the same reason `navigate` is the router's.
   *
   * They are the same thing while a space owns the address bar, and they stop being the same the moment it does
   * not: a space embedded in an application with a router of its own routes in memory, so the window's address
   * never moves and matching the page against it left every internal link doing nothing at all.
   *
   * Absent in a widget render, which has no router to ask (`NavigationProvider`).
   */
  const routerLocation = router?.location;
  // How it came there — a link, or back and forward — for the scroll it opens at.
  const navigationType = router?.navigationType;
  const { queryParams, hostname, origin, location } = useNavigation({ server, routerLocation });
  const pageDefinitionsRef = useRef(pageDefinitions);
  pageDefinitionsRef.current = pageDefinitions;
  const pageFoldersRef = useRef(pageFolders);
  pageFoldersRef.current = pageFolders;
  const { authenticated, signedOutHere, user, testAccount, state: authState, sessionChangedHere } = use(AuthContext);
  /**
   * Whether the page owns the browser's address — never in the builder's canvas, a widget, a space drawn inside another
   * nor an application's: only such a page loads itself again, or moves its address, for a maintenance.
   */
  const ownsAddress = !builder && !enclosed && renderMode !== 'widget' && server.embed === undefined;
  /**
   * Who this document was sent for: the visitor of the first settled session — the one the page server drew. A page
   * server sends a visitor only what is theirs (pages withheld, parts named `''`), so once somebody signs in or out on
   * the page (`sessionChangedHere`), what the document keeps from the visitor it was sent for is loaded from the server,
   * which sends this one theirs. A session settling as the page starts is no change — unless the server found nobody:
   * it was sent a session past its time, which the page renews as it starts. A test account of the dev tools is no
   * visitor of the server's.
   */
  const visitorNow =
    testAccount !== undefined
      ? undefined
      : authState === 'authenticated'
        ? String(user?.details?.id ?? 'signed-in')
        : authState === 'guest'
          ? ''
          : undefined;
  const sentToNobody = ownsAddress && server.authenticated === false;
  const documentVisitor = useRef<string | undefined>(sentToNobody ? '' : undefined);
  if (documentVisitor.current === undefined && visitorNow !== undefined) {
    documentVisitor.current = visitorNow;
  }

  const visitorChanged =
    (sessionChangedHere === true || sentToNobody) && visitorNow !== undefined && visitorNow !== documentVisitor.current;
  const documentParts = use(SpacePartsContext);
  /** The document's parts, a page's asked alone once its visitor is another: the others at its address may not be theirs. */
  const spaceParts = useMemo<SpaceParts>(
    () =>
      visitorChanged
        ? {
            need: pageId => documentParts.need(pageId, { alone: true }),
            ensure: pageId => documentParts.ensure(pageId, { alone: true })
          }
        : documentParts,
    [documentParts, visitorChanged]
  );
  const visitorChangedRef = useRef(visitorChanged);
  visitorChangedRef.current = visitorChanged;
  useMaintenanceReload({ enabled: ownsAddress, store });
  const routerNavigate = router?.navigate;
  /**
   * The router's `navigate`, reached through a ref: it is a new function whenever the location changes, and the one
   * built on it below is published to the store, where every link on the page reads it. Depending on it made each
   * navigation re-render every link for a function that does the same thing.
   */
  const navigateRef = useRef(routerNavigate);
  useEffect(() => {
    navigateRef.current = routerNavigate;
  }, [routerNavigate]);

  const underTenant = server.tenant !== undefined;
  const paths = useMemo(
    () => routesOf(pageDefinitions, pageFolders, authenticated, previewMode, underTenant),
    [pageDefinitions, pageFolders, authenticated, previewMode, underTenant]
  );
  // Where the router is mounted (`server.basePath`: a tenant's `/acme`), for an address a route is turned into.
  const routerBase = (server.basePath ?? '/').replace(/\/+$/, '');
  /** The page a target opens, for what it needs before it is drawn — read when it is asked, not when it was made. */
  const pageAt = useRef<(target: string) => string | undefined>(() => undefined);
  pageAt.current = target => matchRoutePath(paths, pathOf(target), authenticated).pageId;
  /** What the space's redirects are read against; nothing where it has none. */
  const redirecting = useMemo<RedirectingSpace | undefined>(
    () =>
      redirects?.length
        ? { flat: pageDefinitions, pages: Object.keys(pageDefinitions), pageFolders, settings: { redirects } }
        : undefined,
    [pageDefinitions, pageFolders, redirects]
  );
  /** Where an address no page answers goes on to, by the space's redirects: a page always wins over one from its own. */
  const redirectAt = useCallback(
    (target: string): RedirectAnswer | undefined => redirecting && movedTo(redirecting, target, underTenant),
    [redirecting, underTenant]
  );
  /** The same, of a link about to be followed: sent where it leads at once, never through a "not found". */
  const linkRedirect = useRef<(target: string) => RedirectAnswer | undefined>(() => undefined);
  linkRedirect.current = target => {
    const path = pathOf(target);
    const { action, pageId } = matchRoutePath(paths, path, authenticated);

    return action.type === 'notFound' || redirectsFirst(redirecting, path, pageId, underTenant)
      ? redirectAt(target)
      : undefined;
  };

  /** A target loaded from the server: what a page whose parts cannot be had here does. */
  const loadFromServer = useCallback(
    (target: string) => {
      const base = (server.basePath ?? '/').replace(/\/+$/, '');
      window.location.assign(`${base}${target}`);
    },
    [server.basePath]
  );

  const matchResult = useMemo<{
    action: { type: NavigationStatus; path?: string };
    pathMatch?: PathMatch;
    pageId?: string;
    redirectedFrom?: string;
  }>(() => {
    // A widget names the element it draws. One that names none is a space drawn whole — a `plitziSdk` element, a
    // space inside a plugin — and with no address of its own it shows the page its home address would.
    if (renderMode === 'widget') {
      return {
        action: { type: 'normal', path: '' },
        pageId: currentPageIdProp || matchRoutePath(paths, '/', authenticated).pageId
      };
    }

    return matchRoutePath(paths, location.pathname, authenticated);
  }, [paths, location.pathname, authenticated, renderMode, currentPageIdProp]);

  const { action, pageId = '', pathMatch, redirectedFrom } = matchResult;
  const currentPageId = currentPageIdProp || pageId;
  const sectionScroll = sectionScrollOf(routerLocation?.state);
  useScrollToHash({
    hash: routerLocation?.hash ?? '',
    navigationKey: routerLocation?.key,
    enabled: previewMode && renderMode !== 'widget',
    ...sectionScroll
  });
  useScrollOnNavigation({
    pathname: routerLocation?.pathname ?? '',
    hash: routerLocation?.hash ?? '',
    ...(routerLocation === undefined ? {} : { navigationKey: routerLocation.key }),
    ...(navigationType === undefined ? {} : { action: navigationType }),
    enabled: previewMode && renderMode !== 'widget'
  });

  useEffect(() => {
    pConsole.info(
      'navigation',
      <span>
        Navigated to page{' '}
        <b>{get(pageDefinitions, `${currentPageId}.attributes.name`, currentPageId ? currentPageId : 'Unknown')}</b>
      </span>,
      { status: action.type, elementId: currentPageId }
    );
  }, [action.type, currentPageId, pageDefinitions]);

  /**
   * Where a navigation actually goes.
   *
   * A caller may name a page id, a slug or a path, and the three are resolved here so that everything downstream —
   * the router, and the prefetch below — is talking about the same URL.
   */
  // Where the router is now, for a section of this page (`#plans`): read as an address alone it was the home's.
  const hereRef = useRef('');
  hereRef.current = `${routerLocation?.pathname ?? ''}${routerLocation?.search ?? ''}`;
  const resolveTarget = useCallback(
    (url: string) =>
      url.startsWith('#')
        ? `${hereRef.current}${url}`
        : navigationTarget(pageDefinitionsRef.current, pageFoldersRef.current, url),
    []
  );

  /** Which navigation is the latest: only it goes anywhere, and only it says where the page is going. */
  const latestNavigation = useRef(0);

  /**
   * The router's move, drawn as a view transition when the space asks for one (`moveDrawn`): it ends once the new
   * location is laid out, said here.
   */
  const drawn = useRef<(() => void) | undefined>(undefined);
  useLayoutEffect(() => {
    drawn.current?.();
    drawn.current = undefined;
  }, [location.pathname, location.search]);
  const goTo = useCallback(
    (target: string, replace: boolean, scroll: SectionScroll | undefined) =>
      moveDrawn(() => void navigateRef.current?.(target, { replace, state: sectionScrollState(scroll) }), {
        asked: store.get('schema.settings.viewTransitions'),
        host: browserHost(),
        drawn
      }),
    [store]
  );

  const handleNavigate = useCallback(
    (url: string, { external = false, replace = false, scroll }: NavigateHow = {}) => {
      if (external && typeof window !== 'undefined') {
        if (replace) {
          window.location.replace(url);
        } else {
          window.location.href = url;
        }

        return;
      }

      const asked = resolveTarget(url);
      const moved = store.get('render.maintenance') ? undefined : linkRedirect.current(asked);
      if (moved?.external) {
        handleNavigate(moved.location, { external: true, replace });

        return;
      }

      const target = moved?.location ?? asked;
      const ticket = ++latestNavigation.current;
      // A section of the page on screen: nothing of it is missing, and nothing of it is drawn again. Sent the way a page
      // is, it waited for the page's server data, or a second for a view transition nothing ended — and under
      // maintenance, or in a widget, which has no router, it went nowhere.
      if (isSectionOf(target, hereRef.current)) {
        store.set('navigation.pendingLocation', '');
        if (navigateRef.current) {
          void navigateRef.current(target, { replace, state: sectionScrollState(scroll) });
        } else {
          scrollToSection(target.slice(target.indexOf('#')), scroll);
        }

        return;
      }

      // Under maintenance every address shows the maintenance page, already here, at the home's address: nothing of the
      // page a link names is fetched — its parts, its server data — and the address stays where it is.
      if (store.get('render.maintenance')) {
        store.set('navigation.pendingLocation', '');

        return;
      }

      const pageId = pageAt.current(target);
      const need = pageId ? spaceParts.need(pageId) : 'held';
      if (pageId && visitorChangedRef.current && keptFromVisitor(pageDefinitionsRef.current[pageId])) {
        loadFromServer(target);

        return;
      }

      if (need === 'server') {
        loadFromServer(target);

        return;
      }

      if (pageId && need === 'fetch') {
        store.set('navigation.pendingLocation', target);
        const timedOut = wait(PARTS_TIMEOUT_MS).then(() => {
          throw new Error(`they did not arrive in ${String(PARTS_TIMEOUT_MS / 1000)} s`);
        });
        Promise.race([spaceParts.ensure(pageId), timedOut]).then(
          drawable => {
            if (latestNavigation.current !== ticket) {
              return;
            }

            if (drawable) {
              handleNavigate(url, { replace, ...(scroll ? { scroll } : {}) });
            } else {
              loadFromServer(target);
            }
          },
          (error: unknown) => {
            pConsole.warning(
              'navigation',
              `The page at ${target} is loaded from the server: its part of the space could not be fetched (${error instanceof Error ? error.message : String(error)})`,
              { status: 'warning', elementId: pageId }
            );
            if (latestNavigation.current === ticket) {
              loadFromServer(target);
            }
          }
        );

        return;
      }

      /**
       * Ask for the destination's data BEFORE going there.
       *
       * A route change renders the new page immediately, and a page whose sections are resolved on the server has
       * no answer for them until an `/_rsc` round trip completes. Rendering first paints a page that contradicts
       * what is coming — an empty article, a link the visitor may not use — and then corrects itself, which is
       * exactly the flicker every SPA that fetches after routing has.
       *
       * `refreshRsc` answers immediately when there is nothing to fetch (no RSC, or a destination with no
       * server-driven element), so an ordinary page navigates as directly as it always did. The timeout is what
       * keeps a slow or dead endpoint from holding the visitor: past it the page goes anyway, and the provider
       * renders its loading state until the answer lands.
       *
       * A second navigation before the first went supersedes it: its prefetch aborts the first one's, and the first
       * one never goes — clicking A and then B used to pass through A on the way.
       */
      if (!store.get('rsc.enabled')) {
        store.set('navigation.pendingLocation', '');
        goTo(target, replace, scroll);

        return;
      }

      store.set('navigation.pendingLocation', target);
      const prefetch = refreshRsc(store, undefined, undefined, { location: target }).finally(() => {
        if (latestNavigation.current === ticket) {
          store.set('navigation.pendingLocation', '');
        }
      });
      const go = () => {
        if (latestNavigation.current === ticket) {
          goTo(target, replace, scroll);
        }
      };
      void Promise.race([prefetch, wait(PREFETCH_TIMEOUT_MS)]).then(go, go);
    },
    [goTo, loadFromServer, resolveTarget, spaceParts, store]
  );

  /**
   * A link about to be followed — on screen — gets its page's parts of the space before it is (`navigation.prefetch`), so
   * the navigation finds them held. One that fails is asked again by the navigation, which says why if it fails there.
   */
  const handlePrefetch = useCallback(
    (url: string) => {
      if (isAbsoluteUrl(url)) {
        return;
      }

      const target = resolveTarget(url);
      const pageId = pageAt.current(linkRedirect.current(target)?.location ?? target);
      if (pageId && !store.get('render.maintenance') && spaceParts.need(pageId) === 'fetch') {
        spaceParts.ensure(pageId).catch(() => undefined);
      }
    },
    [resolveTarget, spaceParts, store]
  );

  const routeParamsValue = useMemo(
    () => routeParamsOf(paths, currentPageId, pathMatch),
    [paths, pathMatch, currentPageId]
  );
  // Rebuilt on every navigation; published as they come, every reader rendered again for params that had not changed.
  const routeParams = useStableValue(routeParamsValue);
  const stableQueryParams = useStableValue(queryParams);
  const urlSearchParams = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const href = origin ? `${origin}${location.pathname}${location.search}` : '';

  /**
   * A page gated on a flag that says no is a page that does not exist — the same answer, status included, as a URL
   * nothing matches.
   *
   * Resolved here rather than read from the `flags` source, for the reason the variables below are: that source is
   * published by a child of this provider, and this is where it is decided whether any child renders. With the same
   * values that source is about to be given, so the two answer alike.
   */
  const pageGate = Object.hasOwn(pageDefinitions, currentPageId)
    ? pageDefinitions[currentPageId].definition.flag
    : undefined;
  const pageGatedOff =
    pageGate !== undefined &&
    !passesFlagGate(
      pageGate,
      flagValues(
        resolveFlags(
          schemaFlags,
          {
            environment,
            hostname,
            routeParams,
            queryParams: stableQueryParams,
            user: flagUserFrom({ authenticated, user }),
            rollout
          },
          flagOverrides
        )
      )
    );

  // A visitor the space's maintenance holds is shown its maintenance page at whatever address, as the server drew it.
  const maintenancePageId = maintenance
    ? maintenancePageOf({ flat: pageDefinitions, pages: Object.keys(pageDefinitions) })
    : undefined;
  /**
   * Under maintenance the page is at the home's address, whatever was asked: the maintenance page belongs to none, and
   * a visitor keeps no deep link to a page that is not there now. Moved in the browser, without a history entry — the
   * server answers every address with the page and a 503, as a crawler should be told of a maintenance, never with a
   * redirect it could take for the page having moved. Only where the page owns its address (`ownsAddress`).
   */
  const awayFromHome = location.pathname !== '/' || location.search !== '' || location.hash !== '';
  const movesHome = maintenancePageId !== undefined && awayFromHome && ownsAddress;
  useEffect(() => {
    if (movesHome && typeof window !== 'undefined') {
      void navigateRef.current?.('/', { replace: true });
    }
  }, [movesHome]);

  /**
   * The space cannot serve the page asked as it should — an essential provider failed, or its server could not be
   * reached — and draws its unavailable page in its place, at the address asked: a reload asks for that page again.
   */
  const unavailablePageId =
    unavailable && maintenancePageId === undefined
      ? unavailablePageOf({ flat: pageDefinitions, pages: Object.keys(pageDefinitions) })
      : undefined;
  // Said of the page asked: another one is the space's again, unless the server said otherwise of it as the navigation
  // asked for it (`rsc.unavailable`) — before it is painted, so the page that cannot be served is never drawn.
  const unavailableAt = useRef(location.pathname);
  useLayoutEffect(() => {
    if (location.pathname === unavailableAt.current) {
      return;
    }

    unavailableAt.current = location.pathname;
    const answered = store.get('rsc.location') === currentRscLocation() ? store.get('rsc.unavailable') : false;
    if ((store.get('render.unavailable') ?? false) !== (answered ?? false)) {
      store.set('render.unavailable', answered ?? false);
    }
  }, [location.pathname, store]);

  // What is shown for a page gated off is the space's "not found" page for its address, as for one nothing matches.
  const shownPageId =
    maintenancePageId ??
    unavailablePageId ??
    (pageGatedOff ? (notFoundPageFor(paths, location.pathname) ?? '') : currentPageId);

  /**
   * A page this document kept from the visitor it was sent for redirects to signing in — and the visitor has signed in
   * since: what it says is no longer theirs, so it is neither followed nor drawn, and the server is asked for the page.
   */
  const heldForServer =
    visitorChanged &&
    action.type === 'redirect' &&
    redirectedFrom !== undefined &&
    keptFromVisitor(pageDefinitions[redirectedFrom]);

  /**
   * The page on screen without its parts of the space — the router changed to it with no navigation, as one page at an
   * address gives way to another when somebody signs in: fetched here, and loaded from the server if they do not come.
   * A navigation fetches them before it goes; this is for what does not navigate.
   */
  const [, setPartsArrived] = useState(0);
  useEffect(() => {
    if (typeof window === 'undefined' || !shownPageId || spaceParts.need(shownPageId) !== 'fetch') {
      return;
    }

    const here = `${location.pathname}${location.search}${location.hash}`;
    spaceParts.ensure(shownPageId).then(
      drawable => {
        if (drawable) {
          // The page was held back for them (below): drawn now, its elements mounting with what they need.
          setPartsArrived(turn => turn + 1);
        } else {
          loadFromServer(here);
        }
      },
      (error: unknown) => {
        pConsole.warning(
          'navigation',
          `The page at ${here} is loaded from the server: its part of the space could not be fetched (${error instanceof Error ? error.message : String(error)})`,
          { status: 'warning', elementId: shownPageId }
        );
        loadFromServer(here);
      }
    );
  }, [shownPageId, spaceParts, location, loadFromServer]);

  /**
   * The page on screen, once somebody signed in or out here, when the document keeps it from whoever it was sent for —
   * withheld, or a part only the server draws: loaded from the server, which sends this visitor theirs. Once per visitor
   * and address, so a page they truly may not see is drawn as its refusal rather than loaded again and again.
   */
  useEffect(() => {
    if (!visitorChanged || typeof window === 'undefined') {
      return;
    }

    if (!heldForServer && !keptFromVisitor(pageDefinitions[shownPageId]) && spaceParts.need(shownPageId) !== 'server') {
      return;
    }

    const here = `${location.pathname}${location.search}${location.hash}`;
    if (serverAsked(visitorNow, here) || !markServerAsked(visitorNow, here)) {
      return;
    }

    loadFromServer(here);
  }, [visitorChanged, visitorNow, heldForServer, shownPageId, pageDefinitions, spaceParts, location, loadFromServer]);

  /**
   * An address this router has no page for, asked of the server once per visitor and address when the answer may be
   * another there: the visitor is no longer the one the document was sent for, who may have been kept from the page as
   * if it did not exist (`whenRefused: 'notFound'`); or the address was reached in the browser — a link, a redirect after
   * signing in — in a space that serves tenants, whose pages are not this router's. The address the server sent the
   * document for is never asked again for the same visitor: there "not found" is the server's own answer. Drawn here,
   * the owner who signed in on the space's page was shown "Nothing here" for her salon's dashboard, which the server
   * serves.
   */
  const delivered = useRef(`${location.pathname}${location.search}`);
  useEffect(() => {
    if (typeof window === 'undefined' || renderMode === 'widget' || action.type !== 'notFound') {
      return;
    }

    const here = `${location.pathname}${location.search}`;
    const mayBeATenants = here !== delivered.current && store.get('schema.settings.tenants') !== undefined;
    if ((!visitorChanged && !mayBeATenants) || redirectAt(here)) {
      return;
    }

    if (serverAsked(visitorNow, here) || !markServerAsked(visitorNow, here)) {
      return;
    }

    loadFromServer(`${here}${location.hash}`);
  }, [action.type, location, redirectAt, renderMode, store, visitorChanged, visitorNow, loadFromServer]);

  /**
   * An address the server answered with its page may be asked again: a session past its time once more, hours later in
   * the same tab, was left at "not found" for having been asked the first time.
   */
  const served = action.type === 'normal' && !visitorChanged && !keptFromVisitor(pageDefinitions[shownPageId]);
  useEffect(() => {
    if (served && visitorNow !== undefined) {
      forgetServerAsked(visitorNow, delivered.current);
    }
  }, [served, visitorNow]);

  useSdkStoreSync(
    [
      'navigation.urlSearchParams',
      'navigation.routeParams',
      'navigation.queryParams',
      'navigation.hostname',
      'navigation.origin',
      'navigation.href',
      'navigation.currentPageId',
      'navigation.navigate',
      'navigation.prefetch',
      'navigation.embedded'
    ],
    [
      urlSearchParams,
      routeParams,
      stableQueryParams,
      hostname,
      origin,
      href,
      shownPageId,
      handleNavigate,
      handlePrefetch,
      server.embed !== undefined
    ],
    { raw: true }
  );

  // A page whose parts of the space are on their way is not drawn without them: elements mounted with nothing to draw
  // do not come back for what arrives after.
  if (typeof window !== 'undefined' && shownPageId && spaceParts.need(shownPageId) === 'fetch') {
    return null;
  }

  // Under maintenance the address does not matter — found, missing, withheld or redirecting: the maintenance page is
  // shown, with the 503 the server sends it under.
  if (maintenancePageId !== undefined) {
    if (ssrResult) {
      ssrResult.status = 503;
    }

    return children;
  }

  // In the place of the page asked, whatever it is: the space's unavailable page, with the 503 the server sends it under.
  if (unavailablePageId !== undefined) {
    if (ssrResult) {
      ssrResult.status = 503;
    }

    return children;
  }

  const unanswered = action.type === 'notFound' || pageGatedOff;
  const byId = renderMode !== 'widget' && redirectsFirst(redirecting, location.pathname, pageId, underTenant);
  if (unanswered || byId) {
    const moved = redirectAt(`${location.pathname}${location.search}${routerLocation?.hash ?? ''}`);
    if (moved) {
      if (ssrResult) {
        ssrResult.redirect = moved.external ? moved.location : `${routerBase}${moved.location}`;
        ssrResult.status = moved.status;

        return null;
      }

      // Another site's, or an address of this one the router has no page for — a file, a tenant's — is the browser's: a
      // space drawn inside another's page moves only its own.
      const onRouter =
        !moved.external &&
        (!ownsAddress || matchRoutePath(paths, pathOf(moved.location), authenticated).action.type !== 'notFound');
      if (onRouter) {
        return <Navigate to={moved.location} replace />;
      }

      window.location.replace(moved.external ? moved.location : `${routerBase}${moved.location}`);

      return null;
    }
  }

  if (unanswered) {
    if (ssrResult) {
      ssrResult.status = 404;
    }

    // The space's own "not found" page — a page whose slug is `*` — or, in a space that declares none, the words.
    return shownPageId ? children : 'Not Found';
  }

  if (action.type === 'accessDenied') {
    if (ssrResult) {
      ssrResult.status = 403;
    }

    return 'Access Denied';
  }

  if (heldForServer && !serverAsked(visitorNow, `${location.pathname}${location.search}${location.hash}`)) {
    return null;
  }

  if (action.type === 'redirect') {
    /**
     * Off this origin entirely — a space whose sign-in lives somewhere else, which is what one shared sign-in
     * screen for a whole platform looks like from in here.
     *
     * It carries `redirect` so wherever it lands can send the visitor back to the page they actually asked for;
     * without it a deep link into a members area becomes "you are now signed in, on the home page".
     *
     * `<Navigate>` cannot do this: it is a ROUTER instruction, so it treats an absolute URL as a path and lands
     * on `/https:/auth.example.com`. A full-page assignment is the only thing that leaves this origin.
     */
    /**
     * Resolved against the space's variables FIRST, because a page attribute is not.
     *
     * `unauthorizedPageRedirect` is stored raw — nothing interpolates page attributes the way it interpolates a
     * step's params — so a space that writes `{{authUrl}}/` there redirected to the literal `/{{authUrl}}`. It is
     * written as a variable rather than a host precisely because the sign-in screen is at a different address in
     * every environment, which is the whole reason this field can name another origin at all.
     */
    /**
     * Resolved from `schema.variables`, NOT from the published `runtime.sources.variables`.
     *
     * The provider that publishes those is a CHILD of this one, and on this branch children never render at all —
     * deciding to redirect is deciding not to render the page. Reading the published map here therefore always saw
     * an empty object, and the redirect went to the literal `{{authUrl}}/`.
     */
    const redirectedAs: RedirectedAs = authenticated ? 'signedIn' : signedOutHere ? 'signedOutHere' : 'signedOut';
    /**
     * One who signed out on a page for members goes home, a guest: the page's redirect is for a guest who asked for it,
     * and sent the one who had just left to sign in again. A home for members too leaves them to the page's word.
     */
    if (redirectedAs === 'signedOutHere' && matchRoutePath(paths, '/', false).action.type === 'normal') {
      return <Navigate to="/" replace />;
    }

    const variables = resolveVariables(schemaVariables, { queryParams, routeParams, hostname, environment });
    const resolved = action.path ? String(processTwig(action.path, { variables }, false, true)) : '';
    if (resolved && isAbsoluteUrl(resolved)) {
      // A journey's test account holds no session the server knows: the site it would be sent to judges by that
      // session, and would only send it back. The page stays, and the journey moves on from it.
      if (testAccount !== undefined) {
        return children;
      }

      const target = offSiteTarget(resolved, location, redirectedAs, routerBase);
      if (ssrResult) {
        ssrResult.redirect = target;

        return null;
      }

      window.location.assign(target);

      return null;
    }

    // A sign-in of this space is told where the visitor was going too, the whole address as one elsewhere is: a run's
    // guest sent to `/sign-in` was signed in on the home page. A signed-in visitor sent off a signed-out page goes
    // back where that address says, when it says — signing in on the sign-in is what sends them off it. One who signed
    // out on the page is told nowhere, as off the site.
    const onSite =
      action.path && redirectedAs === 'signedOut'
        ? withRedirect(action.path, currentUrl(location, routerBase))
        : ((authenticated ? returnTo(location, routerBase) : undefined) ?? action.path ?? '');
    if (ssrResult) {
      // The server answers with an address, not a route: the base the router is mounted under goes in front.
      ssrResult.redirect = onSite.startsWith('/') ? `${routerBase}${onSite}` : onSite;

      return null;
    }

    return <Navigate to={onSite} replace />;
  }

  return children;
};

/** Inside a router: what it says of the address, read on every render and handed to the navigation. */
const RoutedNavigation = (props: NavigationProviderProps) => {
  const location = useLocation();
  const navigationType = useNavigationType();
  const navigate = useNavigate();

  return <NavigationCore {...props} router={{ location, navigationType, navigate }} />;
};

/**
 * The space's navigation. A widget render has no router — it draws one element, or a space inside another — so it
 * navigates without one; every other render reads the router it is mounted in. The mode is fixed for a render's life,
 * so neither branch is ever swapped for the other under the same tree.
 */
const NavigationProvider = (props: NavigationProviderProps) => {
  const { renderMode } = useRenderSettings();

  return renderMode === 'widget' ? <NavigationCore {...props} /> : <RoutedNavigation {...props} />;
};

export default NavigationProvider;
