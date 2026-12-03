import { dataDirLookup } from '@plitzi/sdk-kernel/data';
import { privateOriginsOf } from '@plitzi/sdk-kernel/outbound';

import { createAuth } from './auth/createAuth';
import { identityOf } from './auth/identity';
import { createSpaceAccountsStage } from './auth/spaceAccounts';
import { connectorRscData } from '../modules/rsc/connectorRscData';
import { createAuthApiStage } from './http/stages/authApi';
import { hostSessionStages } from './http/stages/authRoutes';
import { createProvidersStage } from './http/stages/providers';
import { createRenewalEndpointStage, createSessionRenewalStage } from './http/stages/sessionRenewal';
import { createPageServer } from './server/pageServer';
import { resolveServices } from './services/resolve';

import type { SSRPageServerConfig, SSRServerConfig } from '../types';
import type { SSRServer } from '../types';
import type { AuthSettings } from './auth/createAuth';
import type { UsersAdapter } from './auth/users';
import type { TenantAwareResolution, TenantsAdapter } from '../adapters/space';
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

/** Who a request is: the server's own, made from `users` — never given beside it. */
type IdentityAdapterKeys = 'getUser' | 'authenticate' | 'endSession' | 'endSessions' | 'exchangeCredential';

/**
 * What a page server reads from outside it: the space (`getSpaceDeployment`, `getOfflineData`, …) and its people
 * (`users`). Who a request is — `getUser` and the sign-in adapters — the server answers itself from `users`.
 */
export type ServerAdapters = Omit<SSRPageAdapters, IdentityAdapterKeys | 'getSpaceDeployment'> & {
  /**
   * Which space a request is for — `createSpaceAdapters`' answers it, and reads each request's tenant too when the
   * deployment has `tenants`.
   */
  getSpaceDeployment: SSRPageAdapters['getSpaceDeployment'] | TenantAwareResolution;
  /** The deployment's people (`UsersAdapter`): who they are, their sessions, what they may do. */
  users?: UsersAdapter;
  /**
   * The deployment's tenants (`TenantsAdapter`): the directory a request's tenant resolves through, the store the
   * `tenant.*` tasks write, and who of a tenant's people holds what — before `users.access`.
   */
  tenants?: TenantsAdapter;
};

/**
 * What a deployment gives `createServer`. What its pages and stages read of its people's sessions — the cookies'
 * naming (`authCookie`), what pages are told of signing in (`pageAuth`), "Sign in with Plitzi" (`signIn`) — is made
 * from `auth` and `adapters.users`, never given beside them.
 */
export type ServerConfig = Omit<
  SSRServerConfig,
  'adapters' | 'signIn' | 'pageAuth' | 'authCookie' | (typeof ENGINE_KEYS)[number]
> & {
  /** What this server is handed of the actions engine (`createPlatform` builds it): absent, it runs no actions. */
  engine?: PageEngine;
  /** A page server resolves and renders a space on every request, so the two adapters that do it are required
   *  here — see {@link SSRPageAdapters}. They are optional on the shared type because a server that renders no
   *  page (a dedicated MCP one) has nothing to answer them with. */
  adapters: ServerAdapters;
  /**
   * How the credentials of `adapters.users` are made — its keys and issuer, the CSRF secret, the cookies' names, the
   * password policy (`AuthSettings`). Settings, not data: who signs in is `adapters.users`. Given with it, the server
   * mounts the `/auth` flows, says who every request is, and tells its pages where they sign in.
   */
  auth?: AuthSettings;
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

/** What a page server reads of its people's sessions, and where each is said now. */
const MADE_FROM_AUTH = {
  authCookie: 'auth.cookie',
  pageAuth: 'auth.pages',
  sessionRenewal: 'auth.renewal',
  signIn: 'adapters.users.providers.plitzi'
} as const;

/**
 * Refused rather than ignored: given beside `auth` by an object the types did not see, the server would serve its own
 * and the deployment would believe its was in force.
 */
const refuseLooseAuthConfig = (config: object): void => {
  const given = Object.entries(MADE_FROM_AUTH).filter(([key]) => key in config);
  if (given.length > 0) {
    throw new Error(
      `createServer does not take ${given.map(([key]) => key).join(', ')}: ` +
        `${given.map(([key, now]) => `${key} is ${now}`).join(', ')}.`
    );
  }
};

/** The renewal stage in front of whatever else gates itself, when there is anywhere to renew. */
const withRenewal = (extensions: PipelineExtensions | undefined, url: string | undefined): PipelineExtensions => ({
  ...extensions,
  preAuth: [...(extensions?.preAuth ?? []), ...(url ? [createSessionRenewalStage(url)] : [])]
});

const IDENTITY_ADAPTERS: readonly IdentityAdapterKeys[] = [
  'getUser',
  'authenticate',
  'endSession',
  'endSessions',
  'exchangeCredential'
];

/**
 * Refused rather than served: who a request is was given as adapters of its own, which the types no longer take but an
 * object built elsewhere still carries — and a page server would answer it, bypassing `users` and `access`.
 */
const refuseIdentityAdapters = (adapters: object): void => {
  const given = IDENTITY_ADAPTERS.filter(key => key in adapters);
  if (given.length > 0) {
    throw new Error(
      `createServer's adapters do not take ${given.join(', ')}: who signs in is adapters.users — its accounts, ` +
        'sessions and access — with auth saying how credentials are made; auth.flows: false where /auth is served elsewhere'
    );
  }
};

/** The resolution of a request's space, reading its tenant in `tenants`' directory when the deployment has them. */
const withTenants = (
  resolve: ServerAdapters['getSpaceDeployment'],
  tenants: TenantsAdapter | undefined
): SSRPageAdapters['getSpaceDeployment'] => {
  if (!tenants) {
    return resolve;
  }

  if (!('withTenants' in resolve)) {
    throw new Error(
      'adapters.tenants needs getSpaceDeployment from createSpaceAdapters (@plitzi/sdk-server/adapters), which reads a ' +
        "request's tenant after its space — this one cannot"
    );
  }

  return resolve.withTenants(tenants.directory);
};

/** The auth of `adapters.users`, made with `auth`'s settings — refused when one is given without the other. */
const authOf = (users: UsersAdapter | undefined, settings: AuthSettings | undefined) => {
  if (users && !settings) {
    throw new Error(
      'adapters.users needs auth: { tokens, secret } beside it — how its credentials are signed (tokens.keys: ' +
        'generateTokenKeys() of @plitzi/sdk-kernel/tokens, kept as a secret; secret: 32 characters or more)'
    );
  }

  if (settings && !users) {
    throw new Error('auth says how the credentials of adapters.users are made: give adapters.users, who signs in');
  }

  return users && settings ? createAuth({ users, ...settings }) : undefined;
};

export const createServer = (
  { auth: settings, engine, ...config }: ServerConfig,
  given?: PipelineExtensions
): SSRServer => {
  refuseEngineConfig(config);
  refuseLooseAuthConfig(config);
  refuseIdentityAdapters(config.adapters);
  const { users, tenants, getSpaceDeployment: resolve, ...rest } = config.adapters;
  const spaceAdapters: SSRPageAdapters = { ...rest, getSpaceDeployment: withTenants(resolve, tenants) };
  const auth = authOf(users, settings);
  // Who a request is: its session, a space's own people on their host (each a realm of its own, whose auth answers
  // `/auth/*` there), and what each holds — a tenant's people's roles first, then `users.access`.
  const who =
    auth && users && settings
      ? identityOf({ auth, users, settings, ...(tenants?.access ? { tenantsAccess: tenants.access } : {}) })
      : undefined;
  const access = who?.access;
  const spaceAccounts = who?.spaceAccounts;
  const providers = users?.providers;
  // A space's own sign-in in front of every other: on its host, `/auth/*` is its own.
  // What this host answers of its people's sessions, after a space's own (whose `/auth/*` is its own on its host).
  const extensions: PipelineExtensions | undefined = auth
    ? {
        ...given,
        preAuth: [
          ...(spaceAccounts ? [createSpaceAccountsStage(spaceAccounts)] : []),
          ...hostSessionStages(auth.basePath, { flows: settings?.flows !== false }),
          ...(given?.preAuth ?? [])
        ]
      }
    : given;
  if (!auth) {
    const resolvedConfig = withRsc({ ...config, adapters: spaceAdapters }, engine);

    return createPageServer(resolvedConfig, resolveServices(resolvedConfig), extensions, engine);
  }

  // Who a request is, and — unless the flows are served elsewhere (`auth.flows: false`) — signing in here: a page server
  // whose sign-in lives on another host only reads sessions, and signs out of its own.
  const serves = settings?.flows !== false;
  const identity: Partial<SSRPageAdapters> = serves
    ? auth.ssrAdapters
    : {
        ...auth.ssrIdentityAdapters,
        endSession: auth.ssrAdapters.endSession,
        endSessions: auth.ssrAdapters.endSessions
      };

  // The adapter-only login/logout stages answer on these same paths and run first, and all they can say about a
  // successful sign-in is a bodyless 200 — they hold a session, not the account behind it. Left standing they
  // shadow the flows below, so a client that signed in correctly got nothing back to prove it.
  const resolved: SSRPageServerConfig = withRsc(
    {
      ...config,
      authCookie: auth.cookieConfig,
      crossSiteWrites: {
        ...config.crossSiteWrites,
        origins: [...(config.crossSiteWrites?.origins ?? []), ...auth.platformOrigins]
      },
      ...(serves || settings.pages ? { pageAuth: auth.pageAuth } : {}),
      ...(providers?.plitzi ? { signIn: providers.plitzi } : {}),
      adapters: { ...spaceAdapters, ...who?.through(identity) }
    },
    engine
  );

  // `preAuth`, because these gate themselves: each flow already states what a caller must present, and half of
  // them are what a signed-out visitor uses to sign in. Renewal sits there too: it has to act before the auth chain
  // resolves a guest out of a session that is only half-lapsed.
  const withAuthRoutes: PipelineExtensions = serves
    ? {
        ...extensions,
        preAuth: [
          ...(extensions?.preAuth ?? []),
          createAuthApiStage(auth, auth.basePath, access),
          createRenewalEndpointStage(auth),
          ...(providers && settings ? [createProvidersStage(auth, providers, settings)] : [])
        ]
      }
    : (extensions ?? {});
  const renewal = settings?.renewal;
  const renewalUrl =
    renewal === false ? undefined : (renewal?.url ?? (serves ? `${auth.basePath}/refresh` : undefined));

  return createPageServer(resolved, resolveServices(resolved), withRenewal(withAuthRoutes, renewalUrl), engine);
};
