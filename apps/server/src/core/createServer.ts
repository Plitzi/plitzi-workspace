import { dataDirLookup } from '@plitzi/sdk-kernel/data';
import { privateOriginsOf } from '@plitzi/sdk-kernel/outbound';

import { withAccess } from './auth/access';
import { createSpaceAccountsStage, withSpaceAccounts } from './auth/spaceAccounts';
import { connectorRscData } from '../modules/rsc/connectorRscData';
import { createAuthApiStage } from './http/stages/authApi';
import { createRenewalEndpointStage, createSessionRenewalStage } from './http/stages/sessionRenewal';
import { createPageServer } from './server/pageServer';
import { resolveServices } from './services/resolve';

import type { SSRPageServerConfig, SSRServerConfig } from '../types';
import type { SSRServer } from '../types';
import type { UserAccess } from './auth/access';
import type { Auth } from './auth/createAuth';
import type { SpaceAccountsConfig } from './auth/spaceAccounts';
import type { PipelineExtensions } from './http/pageContext';
import type { PageEngine } from '@plitzi/sdk-kernel/engine';
import type { SSRPageAdapters } from '@plitzi/sdk-kernel/types';

export { resolveServices } from './services/resolve';
export type { PipelineExtensions } from './http/pageContext';
export type { ResolvedServices } from './services/resolve';

/**
 * What a page server is not configured with: the actions engine's own configuration, which `createPlatform` builds the
 * engine from and hands the server (`engine`), or a worker runs elsewhere (docs/en/server-packages.md, D12).
 */
const ENGINE_KEYS = ['action', 'functions', 'connectors', 'realtime'] as const;

export type ServerConfig = Omit<SSRServerConfig, 'adapters' | (typeof ENGINE_KEYS)[number]> & {
  /** What this server is handed of the actions engine (`createPlatform` builds it): absent, it runs no actions. */
  engine?: PageEngine;
  /** A page server resolves and renders a space on every request, so the two adapters that do it are required
   *  here — see {@link SSRPageAdapters}. They are optional on the shared type because a server that renders no
   *  page (a dedicated MCP one) has nothing to answer them with. */
  adapters: SSRPageAdapters;
  /**
   * A `createAuth(...)` result, and the whole of wiring sessions into a page server: the three adapters it answers
   * for get filled in, and the cookie naming comes with them.
   *
   * That last part is the reason this takes the object rather than leaving a deployment to spread `ssrAdapters`
   * itself. The naming would then be declared twice — here and in `createAuth` — and the two halves would write and
   * read a session under different names the first time one of them was edited alone. Anything set explicitly on
   * `adapters` or `authCookie` still wins, so a deployment can override one piece without giving up the rest.
   */
  auth?: Auth;
  /**
   * Spaces that sign their own people in, each with an auth of its own: on such a space's host its auth
   * answers `/auth/*` and says who the visitor is, in front of `auth`'s.
   */
  spaceAccounts?: SpaceAccountsConfig;
  /**
   * What a signed-in person may do here beyond their account's own roles — the roles they hold in the tenant whose
   * page asked (`createFileTenants(…).access`), or any the deployment keeps apart. Asked after the session is
   * read; never for a space's own accounts, whose `spaceAccounts.access` says it.
   */
  access?: UserAccess;
  /**
   * Where a page request whose access cookie has died, while its refresh cookie lives on, is sent to renew before
   * the page is rendered — so the server renders the visitor the browser is about to become, rather than a guest
   * the browser then replaces. The endpoint is `GET <basePath>/refresh`, served by `auth` here or by
   * `mountAuthRoutes` wherever `/auth` lives.
   *
   * On by default with `auth`, at its own `/refresh`. Without it, name the endpoint — an absolute URL when another
   * host serves `/auth` (a host sharing the session's cookie domain, or the hint that triggers this never arrives).
   * `false` turns it off.
   */
  sessionRenewal?: { url: string } | false;
};

/** The server this package makes: pages and RSC, mounting whatever the config enables, plus any stages a
 *  companion package contributes through `extensions`. The MCP endpoint, the widget proxy and draft-preview
 *  arrive that way from `@plitzi/sdk-mcp`, which a page-only deployment never installs.
 *
 *  A dedicated MCP server is `createServer` from `@plitzi/sdk-mcp` — it builds none of the render template,
 *  caches or plugin manager this one does. */
/**
 * Fills in `getRscData` from whatever can produce a server element's data — `connectors`, `action.lookups`, the
 * files of `dataDir` and `publicDir`, another site's address — when the deployment did not write one. Always, then:
 * a provider that asks another site needs nothing configured, and with none of the rest it drew empty until the
 * browser asked.
 *
 * The lookups are already here and the assembly is entirely this package's — a resolver over `resolveRscData`.
 * Leaving it out meant every deployment passed the same lookups twice: once as config, for the write endpoint,
 * and once folded by hand into an adapter, for the read.
 *
 * Actions count on their own: a space whose server elements name actions rather than connectors has nothing to
 * configure under `connectors`, and keying this on that alone left its `render` elements resolving to nothing
 * with no configuration missing anywhere.
 */
const withRsc = <T extends Omit<SSRPageServerConfig, (typeof ENGINE_KEYS)[number]>>(
  config: T,
  engine: PageEngine | undefined
): T => {
  if (config.adapters.getRscData) {
    return config;
  }

  return {
    ...config,
    adapters: {
      ...config.adapters,
      getRscData: connectorRscData({
        ...(engine?.resolveElement ? { engine: engine.resolveElement } : {}),
        publicDir: config.publicDir,
        // The engine's lookup when it has one (`action.lookups.getData`), else the files of `dataDir`: a `/data/<file>`
        // provider reads what a function's `ctx.data` reads.
        data: engine?.data ?? (config.dataDir ? dataDirLookup(config.dataDir) : undefined),
        elementTimeoutMs: config.rsc?.elementTimeoutMs,
        deferAfterMs: config.rsc?.deferAfterMs,
        sayFailures: config.devMode === true,
        outbound: { privateOrigins: privateOriginsOf(config.outbound?.privateOrigins) },
        visitorCredentials: config.rsc?.visitorCredentials,
        ...(config.paintedDefaults ? { paintedDefaults: config.paintedDefaults } : {})
      })
    }
  };
};

/** Refused rather than ignored: an `action` given here would leave every call a 404 with nothing said. */
const refuseEngineConfig = (config: object): void => {
  const given = ENGINE_KEYS.filter(key => key in config);
  if (given.length > 0) {
    throw new Error(
      `createServer serves pages: ${given.join(', ')} ${given.length === 1 ? 'is' : 'are'} the actions engine's configuration. ` +
        'Use createPlatform (@plitzi/sdk-server/platform) for pages and actions in one process, or a worker of its own.'
    );
  }
};

/** Who a request is: the deployment's `access` over its accounts, and a space's own people in front of both. */
const withSpaceAccountsAndAccess = (
  adapters: SSRPageAdapters,
  spaceAccounts: SpaceAccountsConfig | undefined,
  access: UserAccess | undefined
): SSRPageAdapters => {
  const accessed = access ? withAccess(adapters, access) : adapters;

  return spaceAccounts ? withSpaceAccounts(accessed, spaceAccounts) : accessed;
};

/** The renewal stage in front of whatever else gates itself, when there is anywhere to renew. */
const withRenewal = (extensions: PipelineExtensions | undefined, url: string | undefined): PipelineExtensions => ({
  ...extensions,
  preAuth: [...(extensions?.preAuth ?? []), ...(url ? [createSessionRenewalStage(url)] : [])]
});

export const createServer = (
  { auth, sessionRenewal, engine, spaceAccounts, access, ...config }: ServerConfig,
  given?: PipelineExtensions
): SSRServer => {
  refuseEngineConfig(config);
  // A space's own sign-in in front of every other: on its host, `/auth/*` is its own.
  const extensions: PipelineExtensions | undefined = spaceAccounts
    ? { ...given, preAuth: [createSpaceAccountsStage(spaceAccounts), ...(given?.preAuth ?? [])] }
    : given;
  if (!auth) {
    const resolvedConfig = withRsc(
      { ...config, adapters: withSpaceAccountsAndAccess(config.adapters, spaceAccounts, access) },
      engine
    );

    return createPageServer(
      resolvedConfig,
      resolveServices(resolvedConfig),
      withRenewal(extensions, sessionRenewal ? sessionRenewal.url : undefined),
      engine
    );
  }

  // Only what the deployment actually supplied overrides auth's answers. A plain spread would let a `getUser: undefined`
  // — which is what an adapter factory emits for a capability it does not provide — silently unwire the session, and
  // the page would render every visitor as a guest while `/auth/session` insisted they were signed in.
  // Read as `unknown` on purpose: the type says an optional adapter is either present or absent, while an object can
  // perfectly well carry the key with `undefined` in it — which is exactly the case being filtered out.
  // The cast is what TS cannot derive: dropping only the `undefined` values leaves the two adapters a page server
  // requires exactly where they were, since neither can have been undefined to begin with.
  const entries = Object.entries(config.adapters) as [string, unknown][];
  const supplied = Object.fromEntries(entries.filter(([, value]) => value !== undefined)) as SSRPageAdapters;

  // The adapter-only login/logout stages answer on these same paths and run first, and all they can say about a
  // successful sign-in is a bodyless 200 — they hold a session, not the account behind it. Left standing they
  // shadow the flows below, so a client that signed in correctly got nothing back to prove it. A deployment that
  // named its own paths keeps them: it asked for those endpoints, and they are then somewhere else entirely.
  const resolved: SSRPageServerConfig = withRsc(
    {
      loginPath: false,
      logoutPath: false,
      exchangePath: false,
      ...config,
      authCookie: config.authCookie ?? auth.cookieConfig,
      crossSiteWrites: {
        ...config.crossSiteWrites,
        origins: [...(config.crossSiteWrites?.origins ?? []), ...auth.platformOrigins]
      },
      pageAuth: config.pageAuth ?? auth.pageAuth,
      adapters: withSpaceAccountsAndAccess({ ...auth.ssrAdapters, ...supplied }, spaceAccounts, access)
    },
    engine
  );

  // `preAuth`, because these gate themselves: each flow already states what a caller must present, and half of
  // them are what a signed-out visitor uses to sign in. Renewal sits there too: it has to act before the auth chain
  // resolves a guest out of a session that is only half-lapsed.
  const withAuthRoutes: PipelineExtensions = {
    ...extensions,
    preAuth: [
      ...(extensions?.preAuth ?? []),
      createAuthApiStage(auth, auth.basePath, access),
      createRenewalEndpointStage(auth)
    ]
  };
  const renewalUrl = sessionRenewal === false ? undefined : (sessionRenewal?.url ?? `${auth.basePath}/refresh`);

  return createPageServer(resolved, resolveServices(resolved), withRenewal(withAuthRoutes, renewalUrl), engine);
};
