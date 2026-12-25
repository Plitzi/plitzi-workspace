import { get } from '@plitzi/plitzi-ui/helpers';
import { useMemo, use, useCallback, useRef } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';

import { AuthContext } from '@plitzi/sdk-auth';
import { useNavigation, getPaths, matchRoutePath, getRouteParams } from '@plitzi/sdk-navigation';
import { resolveVariables } from '@plitzi/sdk-shared/dataSource';
import { sectionScrollState } from '@plitzi/sdk-shared/helpers';
import { processTwig } from '@plitzi/sdk-shared/helpers/twigWrapper';
import { isAbsoluteUrl, navigationTarget, redirectFor } from '@plitzi/sdk-shared/navigation';
import { useBuilderStore, useRenderSettings, useBuilderStoreSync } from '@plitzi/sdk-shared/store';
import atPlace from '@pmodules/App/helpers/atPlace';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import { pathWithinBase } from './pathWithinBase';

import type { NavigateHow, RouteParams } from '@plitzi/sdk-shared';
import type { ReactNode } from 'react';

export type NavigationProviderProps = {
  children?: ReactNode;
};

const NavigationProvider = ({ children }: NavigationProviderProps) => {
  const [[pageFolders, pageDefinitions, urlTest, journeyOnCanvas, schemaVariables, redirects]] = useBuilderStore([
    'schema.pageFolders',
    'pageDefinitions',
    'urlTest',
    'journeyOnCanvas',
    'schema.variables',
    'schema.settings.redirects'
  ]);
  const { previewMode, environment } = useRenderSettings();
  const { server } = useBuilderNetwork();
  const { authenticated } = use(AuthContext);
  // Where the router is — the host's, or the builder's own, mounted at its base — never the window: a router in memory
  // never moves it.
  const routerLocation = useLocation();
  const { queryParams, hostname, origin, location } = useNavigation({ server, routerLocation });
  const navigate = useNavigate();
  const pageDefinitionsRef = useRef(pageDefinitions);
  pageDefinitionsRef.current = pageDefinitions;
  const pageFoldersRef = useRef(pageFolders);
  pageFoldersRef.current = pageFolders;

  // The canvas leaves every page open for editing; a journey on it is held to their access, as on the server.
  const guarded = !previewMode || journeyOnCanvas === true;
  /**
   * Previewed, an address draws the page of the site tried — a tenant's when one is tried (Variables → URL), else the
   * product's — as the server does; edited, every page is open, each by its id, whichever site it is of.
   */
  const underTenant = previewMode ? urlTest?.tenant !== undefined : undefined;
  const paths = useMemo(
    () => getPaths(pageDefinitions, pageFolders, guarded ? authenticated : undefined, previewMode, underTenant),
    [pageDefinitions, pageFolders, guarded, authenticated, previewMode, underTenant]
  );

  const pagePath = pathWithinBase(location.pathname, server.basePath);
  const matchResult = useMemo(() => matchRoutePath(paths, pagePath, authenticated), [paths, pagePath, authenticated]);

  const { action, pageId: currentPageId, pathMatch } = matchResult;

  const routeParams = useMemo<RouteParams>(() => {
    const path = paths.find(path => path.pageId === currentPageId && !path.isRaw);
    if (!path) {
      return get(pathMatch, 'params', {});
    }

    return {
      ...getRouteParams(path.path).reduce((acum, param) => ({ ...acum, [param]: '' }), {}),
      ...get(pathMatch, 'params', {})
    };
  }, [paths, pathMatch, currentPageId]);
  const urlSearchParams = useMemo(() => new URLSearchParams(location.search), [location.search]);

  /**
   * What the page is resolved against: the editor's own URL, with whatever the author is testing laid over it.
   *
   * Laid over rather than replacing, so a route param the author has not filled in still shows up empty (the page
   * knows it takes one) and every reader downstream — `when` rules, bindings, RSC, an action's input — sees ONE
   * answer. Publishing the override anywhere else would mean two, and the reader that picked the wrong one would
   * be right about a URL nobody is looking at.
   */
  const testedRouteParams = useMemo<RouteParams>(
    () => ({ ...routeParams, ...urlTest?.routeParams }),
    [routeParams, urlTest?.routeParams]
  );
  const testedQueryParams = useMemo(
    () => ({ ...queryParams, ...urlTest?.queryParams }),
    [queryParams, urlTest?.queryParams]
  );
  const testedSearchParams = useMemo(() => {
    if (!urlTest?.queryParams) {
      return urlSearchParams;
    }

    const params = new URLSearchParams(urlSearchParams);
    Object.entries(urlTest.queryParams).forEach(([key, value]) => params.set(key, String(value)));

    return params;
  }, [urlSearchParams, urlTest?.queryParams]);
  const testedHostname = urlTest?.hostname || hostname;
  /**
   * Follows the tested hostname rather than the editor's own address: a link that names `{{navigation.origin}}` is
   * being previewed AS the host the author typed, and answering with the builder's origin would show them a URL
   * pointing back at the editor.
   */
  const testedOrigin = urlTest?.hostname ? `https://${urlTest.hostname}` : origin;

  // A page by its id — as a flow's navigate names one — goes to its full path, as the published page's does: the
  // builder's own reading sent a page with a slug to it relative, and a journey's move to `account` went nowhere.
  const handleNavigate = useCallback(
    (url: string, { external = false, replace = false, scroll }: NavigateHow = {}) => {
      if (external && typeof window !== 'undefined') {
        window.location.href = url;

        return;
      }

      void navigate(atPlace(navigationTarget(pageDefinitionsRef.current, pageFoldersRef.current, url)), {
        replace,
        state: sectionScrollState(scroll)
      });
    },
    [navigate]
  );

  useBuilderStoreSync(
    [
      'navigation.urlSearchParams',
      'navigation.routeParams',
      'navigation.queryParams',
      'navigation.hostname',
      'navigation.origin',
      'navigation.href',
      'navigation.currentPageId',
      'navigation.navigate'
    ],
    [
      testedSearchParams,
      testedRouteParams,
      testedQueryParams,
      testedHostname,
      testedOrigin,
      // As the tested host would show it: the page being previewed, at the address the author is testing it on.
      `${testedOrigin}${location.pathname}${testedSearchParams.size ? `?${testedSearchParams.toString()}` : ''}`,
      currentPageId ?? '',
      handleNavigate
    ],
    { raw: true }
  );

  /**
   * Where a redirect goes, its variables resolved as the published page resolves them: a sign-in kept on another site
   * (`{{authUrl}}/`), or a page for signed-out visitors that sends the signed-in through a hop of the API. The canvas
   * cannot follow one off the space — it would leave the builder — and was sent to the literal `{{…}}` path instead.
   */
  const redirectTo = useMemo(() => {
    if (action.type !== 'redirect' || !action.path) {
      return undefined;
    }

    const variables = resolveVariables(schemaVariables, {
      queryParams: testedQueryParams,
      routeParams: testedRouteParams,
      hostname: testedHostname,
      environment
    });

    return String(processTwig(action.path, { variables }, false, true));
  }, [action, environment, schemaVariables, testedHostname, testedQueryParams, testedRouteParams]);

  /**
   * Previewed, an address no page has goes on where the space's redirects say, as the published page does. Never the
   * 404 page opened by its id: that is the author looking at it, and a redirect from everything (`/*`) would take it.
   */
  const moved = useMemo(
    () =>
      previewMode && action.type === 'notFound' && pagePath !== `/${currentPageId ?? ''}`
        ? redirectFor(
            {
              flat: pageDefinitions,
              pages: Object.keys(pageDefinitions),
              pageFolders,
              settings: { redirects: redirects ?? [] }
            },
            pagePath,
            { search: location.search, underTenant: underTenant === true }
          )
        : undefined,
    [
      action.type,
      currentPageId,
      location.search,
      pageDefinitions,
      pageFolders,
      pagePath,
      previewMode,
      redirects,
      underTenant
    ]
  );

  if (moved?.external) {
    return `This address redirects visitors to ${moved.location}. That is another site, so it does not open on the canvas.`;
  }

  if (moved) {
    return <Navigate to={atPlace(moved.location)} replace />;
  }

  // The space's own "not found" page — a page whose slug is `*` — is a page like any other to edit.
  if (action.type === 'notFound' && !currentPageId) {
    return 'Not found';
  }

  if (action.type === 'accessDenied') {
    return 'Access denied';
  }

  if (redirectTo && isAbsoluteUrl(redirectTo)) {
    return `This page redirects visitors to ${redirectTo}. That is another site, so it does not open on the canvas.`;
  }

  return (
    <>
      {redirectTo && <Navigate to={atPlace(redirectTo)} replace />}
      {children}
    </>
  );
};

export default NavigationProvider;
