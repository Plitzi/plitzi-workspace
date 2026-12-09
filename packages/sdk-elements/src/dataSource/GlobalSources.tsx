import { get } from '@plitzi/plitzi-ui/helpers';
import { useCallback, use, useEffect, useMemo, useRef } from 'react';

import { AuthContext } from '@plitzi/sdk-auth';
import { CONSENT_CATEGORIES, CONSENT_LABELS, consentSource } from '@plitzi/sdk-shared/consent';
import { evaluateComputed } from '@plitzi/sdk-shared/dataSource';
import { flagValues, undeclaredFlagOverrides } from '@plitzi/sdk-shared/flags';
import { useFlagResolution } from '@plitzi/sdk-shared/flags/react';
import { getPathsFromObject } from '@plitzi/sdk-shared/helpers';
import { useStableValue } from '@plitzi/sdk-shared/hooks';
import { NetworkContext } from '@plitzi/sdk-shared/network/react';
import { useCommonStore, useCommonStoreSync, useRenderSettings } from '@plitzi/sdk-shared/store';
import { useTheme, SPACE_THEME_AREA } from '@plitzi/sdk-shared/theme/react';

import useExperiments from './useExperiments';
import usePageClock, { dayOf } from './usePageClock';
import useRegisterSource from './useRegisterSource';
import useResolvedVariables from './useResolvedVariables';

import type { AuthContextValue, SourceField } from '@plitzi/sdk-shared';
import type { ShapedGlobalValue } from '@plitzi/sdk-shared/dataSource';
import type { ReactNode } from 'react';

export type GlobalSourcesProps = {
  children: ReactNode;
};

// Mounts the global data sources at the right tree depth (under the Navigation/Auth/RuntimeState providers).
const GlobalSources = ({ children }: GlobalSourcesProps) => {
  // --- variables ---
  const [[routeParams, queryParams, origin, href, currentPageId, pendingLocation = '', embedded = false]] =
    useCommonStore([
      'navigation.routeParams',
      'navigation.queryParams',
      'navigation.origin',
      'navigation.href',
      'navigation.currentPageId',
      'navigation.pendingLocation',
      'navigation.embedded'
    ]);
  // The same answer the SDK's stylesheet and the router resolve for themselves (`useResolvedVariables`): both need it
  // before this provider has published anything.
  const variablesValue = useResolvedVariables();
  const variablesFields = useCallback(
    () => getPathsFromObject(variablesValue).map(path => ({ path, name: `variables.${path}` })),
    [variablesValue]
  );
  useRegisterSource({ id: 'global', source: 'variables', name: 'Variables', fields: variablesFields });
  useCommonStoreSync('runtime.sources.variables', variablesValue);

  // --- navigation ---
  const [pageDefinitions = {}] = useCommonStore('pageDefinitions');
  const pages = useMemo(
    () =>
      Object.values(pageDefinitions).map(page => ({ value: page.id, label: get(page, 'attributes.name', page.id) })),
    [pageDefinitions]
  );
  /**
   * `origin` is here and `hostname` is not, and the split is deliberate: `hostname` is what a variable's `when` rule
   * matches on, while `origin` is what a LINK needs — scheme and port included — to name this page absolutely.
   * Without it the only way to write "send me back where I am" was a per-environment variable naming each host.
   * `href` is the page itself, whole: the link that shares it. `pending` is a navigation on its way: a link to a page
   * resolved on the server waits for that page's data before it goes, and `pendingLocation` is where it is going.
   * `embedded` is a page in another site's frame (`server.embed`): a space that is a site of its own too leaves its
   * own bar and banners out there.
   */
  const navigationValue = useMemo(
    () =>
      ({
        routeParams,
        queryParams,
        origin,
        href,
        currentPageId,
        pending: pendingLocation !== '',
        pendingLocation,
        embedded
      }) satisfies ShapedGlobalValue<'navigation'>,
    [routeParams, queryParams, origin, href, currentPageId, pendingLocation, embedded]
  );
  const navigationFields = useCallback(() => {
    const fields = getPathsFromObject({ routeParams, queryParams }).map(path => ({
      path,
      name: `navigation.${path}`
    })) as SourceField[];
    const originField = { path: 'origin', name: 'Origin' } as SourceField;
    const hrefField = { path: 'href', name: 'This page’s address' } as SourceField;
    const pendingFields = [
      { path: 'pending', name: 'A navigation is on its way' },
      { path: 'pendingLocation', name: 'Where a navigation is going' },
      { path: 'embedded', name: 'Embedded in another site' }
    ] as SourceField[];
    const currentPageField =
      pages.length > 0
        ? ({ path: 'currentPageId', name: 'Current Page', inputType: 'select', values: pages } as SourceField)
        : ({ path: 'currentPageId', name: 'Current Page' } as SourceField);

    return [...fields, originField, hrefField, ...pendingFields, currentPageField];
  }, [routeParams, queryParams, pages]);
  useRegisterSource({ id: 'global', source: 'navigation', name: 'Navigation', fields: navigationFields });
  useCommonStoreSync('runtime.sources.navigation', navigationValue);

  // --- auth ---
  // Read as partial: with no provider mounted the context is its default `{}`, whatever its type promises.
  const auth: Partial<AuthContextValue> = use(AuthContext);
  const { user, authenticated, state: status, provider } = auth;
  // Keyed on whether the page has a provider at all — the space's or the server's — never on which: the context is
  // the same shape whoever filled it, so a space on a registered provider binds `user.*` exactly like one on `basic`.
  // Reading the name here is what used to leave every non-Plitzi space with an empty auth source while signed in.
  const authValue = useMemo<Record<string, unknown>>(() => {
    if (!provider) {
      return {};
    }

    return {
      isAuthenticated: authenticated,
      // Where auth is in finding out who this is (`init` … `authenticated` | `guest`). Left out with no provider at
      // all. What a page shows while it resolves, and what the kept state waits for before it restores anything.
      ...(status === undefined ? {} : { status }),
      accessToken: user?.accessToken ?? '',
      details: {
        username: '',
        email: '',
        roles: '',
        permissions: '',
        verified: '',
        ...(user?.details ?? {})
      }
    } satisfies ShapedGlobalValue<'auth'>;
  }, [provider, user, authenticated, status]);
  const authFields = useCallback(
    () => getPathsFromObject(authValue).map(path => ({ path, name: `user.${path}` })),
    [authValue]
  );
  useRegisterSource({ id: 'global', source: 'auth', name: 'Auth State', fields: authFields });
  useCommonStoreSync('runtime.sources.auth', authValue);

  /**
   * --- flags
   *
   * The space's feature flags, each as the layers above the space left it: `{{ flags.newCheckout }}` in a binding, a
   * `when`, a computed value. The resolution — which layer decided, which rule matched — goes beside it for the dev
   * tools; the source carries the answers alone. Published before `computed`, which may read them.
   */
  const flagResolution = useFlagResolution(auth);
  const flagsValue = useMemo(() => flagValues(flagResolution), [flagResolution]);
  const flagsFields = useCallback(
    () =>
      Object.keys(flagsValue).map((name): SourceField => ({
        path: name,
        name: `flags.${name}`,
        inputType: 'checkbox'
      })),
    [flagsValue]
  );
  useRegisterSource({ id: 'global', source: 'flags', name: 'Feature Flags', fields: flagsFields });
  useCommonStoreSync('runtime.sources.flags', flagsValue);
  useCommonStoreSync('flags.resolved', flagResolution);
  const [declaredFlags, flagOverrides] = useCommonStore(['schema.flags', 'flags.overrides'])[0];
  // An override only ever answers for a flag the space declares. One that names another is a typo or a flag the
  // space has since removed — either way whoever set it believes something that is not happening, so they are told.
  // Once per change in WHAT is ignored: the overrides object is rebuilt whenever a layer is written again.
  const ignoredOverrides = useStableValue(undeclaredFlagOverrides(declaredFlags, flagOverrides ?? {}));
  useEffect(() => {
    ignoredOverrides.forEach(({ layer, name }) =>
      console.warn(
        `[plitzi] The ${layer} sets the feature flag "${name}", which this space does not declare: the override is ignored. Declare the flag in the space, or remove the override.`
      )
    );
  }, [ignoredOverrides]);

  /**
   * --- experiments
   *
   * The variant (`a`, `b`…) each of the space's tests by chance shows this visitor, by the experiment's name: what a
   * `variants` element chosen by chance draws, and what `{{ experiments.heroTest }}` reads for a flow that reports it. Published before `computed`.
   */
  const experimentsValue = useExperiments();
  const experimentsFields = useCallback(
    () =>
      Object.keys(experimentsValue).map((name): SourceField => ({
        path: name,
        name: `experiments.${name}`,
        inputType: 'select',
        values: [
          { value: 'a', label: 'A' },
          { value: 'b', label: 'B' }
        ]
      })),
    [experimentsValue]
  );
  useRegisterSource({ id: 'global', source: 'experiments', name: 'Experiments', fields: experimentsFields });
  useCommonStoreSync('runtime.sources.experiments', experimentsValue);
  useCommonStoreSync('experiments.assigned', experimentsValue);

  /**
   * --- time
   *
   * The page's clock, minute by minute: `{{ time.now }}` (the start of the minute, ms) and `{{ time.today }}` (the
   * day, UTC). What a page that stays open moves on with — "4 minutes ago" (`ago` reads it), "open now", today's
   * entries — and once a minute at most, so nothing that reads it renders more often than that.
   */
  const now = usePageClock();
  const timeValue = useMemo(() => ({ now, today: dayOf(now) }) satisfies ShapedGlobalValue<'time'>, [now]);
  const timeFields = useCallback(
    (): SourceField[] => [
      { path: 'now', name: 'Now (the minute)' },
      { path: 'today', name: 'Today (UTC)' }
    ],
    []
  );
  useRegisterSource({ id: 'global', source: 'time', name: 'Time', fields: timeFields });
  useCommonStoreSync('runtime.sources.time', timeValue);

  // --- state (canonical runtime/application state) ---
  const [state] = useCommonStore('runtime.state');
  const stateFields = useCallback(
    () => getPathsFromObject(state).map(path => ({ path, name: `state.${path}` })),
    [state]
  );
  useRegisterSource({ id: 'global', source: 'state', name: 'State', fields: stateFields });
  useCommonStoreSync('runtime.sources.state', state);

  /**
   * --- host (whatever the application AROUND this space handed it)
   *
   * The counterpart of the `hostAction` step, and the half without which that step is a one-way shout: a shell
   * cannot list the host's screens unless the host can give it the list. Written into the store by whoever mounts
   * the SDK, published here beside every other source so a binding names it the same way.
   *
   * Empty for a space that IS the page — nobody is embedding it, so nobody has anything to hand it.
   */
  const [host] = useCommonStore('runtime.host');
  const hostFields = useCallback(() => getPathsFromObject(host).map(path => ({ path, name: `host.${path}` })), [host]);
  useRegisterSource({ id: 'global', source: 'host', name: 'Host', fields: hostFields });
  useCommonStoreSync('runtime.sources.host', host);

  /**
   * --- theme
   *
   * For the area the SPACE paints in, not the surface around it: in the builder that is the canvas, which an author
   * switches without switching the editor, and on a published page there is no area and it is the page's own theme.
   * `resolved` is the one anything building a URL or comparing a colour wants — `system` is not a colour.
   */
  const { theme, resolvedTheme } = useTheme(SPACE_THEME_AREA);
  const themeValue = useMemo(
    () => ({ mode: theme, resolved: resolvedTheme }) satisfies ShapedGlobalValue<'theme'>,
    [theme, resolvedTheme]
  );
  const themeFields = useCallback(
    () => getPathsFromObject(themeValue).map(path => ({ path, name: `theme.${path}` })),
    [themeValue]
  );
  useRegisterSource({ id: 'global', source: 'theme', name: 'Theme', fields: themeFields });
  useCommonStoreSync('runtime.sources.theme', themeValue);

  /**
   * --- tenant
   *
   * The tenant this page was asked for, in a space that serves many: what the server that drew the page resolved
   * from where the request arrived, never anything the page holds. Empty everywhere else.
   */
  const { server } = use(NetworkContext);
  const tenantValue = useMemo<Record<string, unknown>>(() => server.tenant ?? {}, [server.tenant]);
  const tenantFields = useCallback(
    () => getPathsFromObject(tenantValue).map(path => ({ path, name: `tenant.${path}` })),
    [tenantValue]
  );
  useRegisterSource({ id: 'global', source: 'tenant', name: 'Tenant', fields: tenantFields });
  useCommonStoreSync('runtime.sources.tenant', tenantValue);

  /**
   * --- consent
   *
   * What the visitor allowed of the site's cookies (`cookieConsent`): kept in a cookie the server reads too, so a page
   * is drawn with what was decided. Nothing granted but what is necessary while nothing was decided.
   */
  const [decision] = useCommonStore('runtime.consent');
  const consentValue = useMemo(() => consentSource(decision) satisfies ShapedGlobalValue<'consent'>, [decision]);
  const consentFields = useCallback(
    (): SourceField[] => [
      { path: 'decided', name: 'Decided' },
      { path: 'choice', name: 'How (all, necessary, custom)' },
      ...CONSENT_CATEGORIES.map(category => ({ path: category, name: `${CONSENT_LABELS[category]} allowed` }))
    ],
    []
  );
  useRegisterSource({ id: 'global', source: 'consent', name: 'Cookie consent', fields: consentFields });
  useCommonStoreSync('runtime.sources.consent', consentValue);

  /**
   * --- maintenance
   *
   * The space's maintenance while it lasts, as the server that drew the page said it (`render.maintenance`): what its
   * maintenance page shows — the message its owner wrote, when it is expected to end. `on` false while it is open.
   */
  const { maintenance } = useRenderSettings();
  const maintenanceValue = useMemo(
    () =>
      (maintenance
        ? {
            on: true,
            since: maintenance.since,
            ...(maintenance.until ? { until: maintenance.until } : {}),
            ...(maintenance.message ? { message: maintenance.message } : {})
          }
        : { on: false }) satisfies ShapedGlobalValue<'maintenance'>,
    [maintenance]
  );
  const maintenanceFields = useCallback(
    (): SourceField[] => [
      { path: 'on', name: 'Under maintenance' },
      { path: 'message', name: 'What visitors are told' },
      { path: 'until', name: 'Expected back (ISO)' },
      { path: 'since', name: 'Since (ISO)' }
    ],
    []
  );
  useRegisterSource({ id: 'global', source: 'maintenance', name: 'Maintenance', fields: maintenanceFields });
  useCommonStoreSync('runtime.sources.maintenance', maintenanceValue);

  /**
   * --- unavailable
   *
   * Why the space's unavailable page is drawn, as the server that drew it said — or the browser, for a server it could
   * not reach (`render.unavailable`): what the page says to each — `down`, `providerFailed`, `providerSlow` — and which
   * providers. `on` false while the space is served.
   */
  const { unavailable } = useRenderSettings();
  const unavailableValue = useMemo(
    () =>
      (unavailable
        ? {
            on: true,
            reason: unavailable.reason,
            ...(unavailable.providers ? { providers: unavailable.providers } : {})
          }
        : { on: false }) satisfies ShapedGlobalValue<'unavailable'>,
    [unavailable]
  );
  const unavailableFields = useCallback(
    (): SourceField[] => [
      { path: 'on', name: 'Shown in the page’s place' },
      { path: 'reason', name: 'Why (down, providerFailed, providerSlow)' },
      { path: 'providers', name: 'The providers that failed' }
    ],
    []
  );
  useRegisterSource({ id: 'global', source: 'unavailable', name: 'Unavailable', fields: unavailableFields });
  useCommonStoreSync('runtime.sources.unavailable', unavailableValue);

  /**
   * --- computed
   *
   * The values a space declares once and reads by name (`{{ computed.xp }}`) instead of repeating one expression in
   * every binding that shows it. Evaluated here, over the globals above, so they change when what they read changes.
   */
  const [definitions] = useCommonStore('schema.settings.computed');
  // The evaluation before this one, so what did not change keeps its object: written during render, like
  // `useStableValue`, and only with what the render produced.
  const previousComputed = useRef<Record<string, unknown> | undefined>(undefined);
  const computedValue = useMemo(
    () =>
      evaluateComputed(
        definitions ?? {},
        {
          variables: variablesValue,
          navigation: navigationValue,
          auth: authValue,
          state: state ?? {},
          host: host ?? {},
          theme: themeValue,
          flags: flagsValue,
          experiments: experimentsValue,
          tenant: tenantValue,
          consent: consentValue
        },
        previousComputed.current
      ),
    [
      definitions,
      variablesValue,
      navigationValue,
      authValue,
      state,
      host,
      themeValue,
      flagsValue,
      experimentsValue,
      tenantValue,
      consentValue
    ]
  );
  previousComputed.current = computedValue;
  const computedFields = useCallback(
    () => getPathsFromObject(computedValue).map(path => ({ path, name: `computed.${path}` })),
    [computedValue]
  );
  useRegisterSource({ id: 'global', source: 'computed', name: 'Computed', fields: computedFields });
  useCommonStoreSync('runtime.sources.computed', computedValue);

  return children;
};

export default GlobalSources;
