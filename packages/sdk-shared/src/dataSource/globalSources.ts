/**
 * The data sources that belong to nobody: published once for the whole space by `GlobalSources`, and named as
 * themselves rather than as `<type>_<id>` — which is what tells them apart from a source an element publishes.
 *
 * One list for everything that has to know them — the runtime evaluating computed values, the authoring validator
 * refusing a binding to a name nothing answers to, an element that may not take one of these names as its id — so a
 * new global is a global everywhere at once.
 */
export const GLOBAL_SOURCES = [
  'variables',
  'navigation',
  'auth',
  'state',
  'host',
  'theme',
  'flags',
  'experiments',
  'time',
  'tenant',
  'consent',
  'maintenance',
  'unavailable',
  'computed'
] as const;

export type GlobalSource = (typeof GLOBAL_SOURCES)[number];

/**
 * What a computed value is evaluated over: every global but `state`, which a flow hands it live, and `computed`, which
 * is what is being evaluated.
 */
export const COMPUTED_GLOBALS = GLOBAL_SOURCES.filter(
  (name): name is Exclude<GlobalSource, 'state' | 'computed'> => name !== 'state' && name !== 'computed'
);

/**
 * The fields of the globals whose shape the platform decides, as `GlobalSources` publishes them: a read of any other
 * — `auth.authenticated` for `auth.isAuthenticated` — resolves to nothing, and the authoring linter says so. An `open`
 * field holds whatever the page puts in it (the route's params, the signed-in account's details), so nothing below it
 * is a mistake. The rest of the globals are the space's own (`variables`, `flags`, `experiments`, `computed`, held to
 * what it declares) or anybody's (`state`, `host`).
 */
export const GLOBAL_SOURCE_FIELDS = {
  navigation: {
    routeParams: 'open',
    queryParams: 'open',
    origin: 'value',
    href: 'value',
    currentPageId: 'value',
    pending: 'value',
    pendingLocation: 'value',
    embedded: 'value'
  },
  auth: { isAuthenticated: 'value', status: 'value', accessToken: 'value', details: 'open' },
  theme: { mode: 'value', resolved: 'value' },
  time: { now: 'value', today: 'value' },
  // The tenant the page was asked for; `brand` holds the space's own fields (`settings.tenants.brand`), `plan` the
  // plan it is on and `features` what that plan includes (`settings.tenants.plans`).
  tenant: { id: 'value', slug: 'value', name: 'value', brand: 'open', plan: 'value', features: 'value' },
  // What the visitor allowed of the site's cookies (`consent/`): whether they decided, how, and each category.
  consent: {
    decided: 'value',
    choice: 'value',
    necessary: 'value',
    preferences: 'value',
    analytics: 'value',
    marketing: 'value'
  },
  // The space's maintenance while it lasts (`render.maintenance`): what its owner told visitors, and when it is expected
  // to end — what its maintenance page says. `on` false, and nothing else, while it is open.
  maintenance: { on: 'value', since: 'value', until: 'value', message: 'value' },
  // Why the space's unavailable page is drawn (`render.unavailable`): `down` — its server cannot be reached or cannot
  // read the space — `providerFailed` or `providerSlow`, and which providers. `on` false, and nothing else, otherwise.
  unavailable: { on: 'value', reason: 'value', providers: 'value' }
} as const satisfies Partial<Record<GlobalSource, Record<string, 'value' | 'open'>>>;

export type ShapedGlobalSource = keyof typeof GLOBAL_SOURCE_FIELDS;

/** What one of those globals publishes: its declared fields and no others, each one a page may leave out. */
export type ShapedGlobalValue<Source extends ShapedGlobalSource> = {
  [Field in keyof (typeof GLOBAL_SOURCE_FIELDS)[Source]]?: unknown;
};
