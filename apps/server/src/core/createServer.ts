import { dataDirLookup } from '@plitzi/sdk-kernel/data';
import {
  MOVED_BASE_OPTIONS,
  refuseLooseAdapters,
  refuseLooseEngineConfig,
  refuseMovedOptions,
  withSpaceReads
} from '@plitzi/sdk-kernel/deployment';
import { checkContentSecurity, checkResponseHeaders } from '@plitzi/sdk-kernel/http';
import { privateOriginsOf } from '@plitzi/sdk-kernel/outbound';

import { createAuth } from './auth/createAuth';
import { declaredAccessOf } from './auth/declaredAccess';
import { identityOf } from './auth/identity';
import { createSpaceAccountsStage } from './auth/spaceAccounts';
import { sayingUnofferedFlows } from './auth/unofferedFlows';
import { createAuthApiStage } from './http/stages/authApi';
import { hostSessionStages } from './http/stages/authRoutes';
import { createProvidersStage } from './http/stages/providers';
import { createRenewalEndpointStage, createSessionRenewalStage } from './http/stages/sessionRenewal';
import { createPageServer } from './server/pageServer';
import { resolveServices } from './services/resolve';
import { connectorRscData } from '../modules/rsc/connectorRscData';

import type { SSRPageServerConfig, SSRServerConfig } from '../types';
import type { SSRServer } from '../types';
import type { AuthSettings } from './auth/createAuth';
import type { UsersAdapter } from './auth/users';
import type { TenantAwareResolution, TenantsAdapter } from '../adapters/space';
import type { PipelineExtensions } from './http/pageContext';
import type { PageEngine } from '@plitzi/sdk-kernel/engine';
import type { RedisConnection } from '@plitzi/sdk-kernel/redis';
import type { IdentityAdapter, SSRPageAdapters } from '@plitzi/sdk-kernel/types';

export { resolveServices } from './services/resolve';
export type { PipelineExtensions } from './http/pageContext';
export type { ResolvedServices } from './services/resolve';

/**
 * What a page server is not configured with: the actions engine's own configuration, which `createPlatform` builds the
 * engine from and hands the server (`engine`), or a worker runs elsewhere (docs/en/server-packages.md, D12).
 */
const ENGINE_KEYS = ['action', 'functions', 'realtime'] as const;

/** A page server's space: which one a request is (`resolve`) and its documents (`document`) above all. */
type PageSpace = SSRPageAdapters['space'];

/**
 * What a page server reads from outside it, one adapter per subject: the space (`space`), its people (`users`), its
 * tenants (`tenants`), what agents write of its draft (`authoring`) and what is recorded of the traffic (`metering`). Who
 * a request is (`identity`) the server answers itself, from `users`.
 */
export type ServerAdapters = Omit<SSRPageAdapters, 'identity' | 'space'> & {
  /**
   * The space (`SpaceAdapter`). Which one a request is for (`resolve`) — `createSpaceAdapters`' answers it, and reads
   * each request's tenant too when the deployment has `tenants`.
   */
  space: Omit<PageSpace, 'resolve'> & { resolve: PageSpace['resolve'] | TenantAwareResolution };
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
 * Fills in `space.rscData` from whatever can produce a server element's data — the space's connectors and actions,
 * the files of `dataDir` and `publicDir`, another site's address — when the deployment did not write one. Always, then:
 * a provider that asks another site needs nothing configured, and with none of the rest it drew empty until the
 * browser asked.
 *
 * The space's adapter is already here and the assembly is entirely this package's — a resolver over `resolveRscData`.
 * Leaving it out meant every deployment gave the same lookups twice: once for the write endpoint, and once folded by
 * hand into an adapter, for the read.
 *
 * Actions count on their own: a space whose server elements name actions rather than connectors has nothing to
 * configure of connectors, and keying this on that alone left its `render` elements resolving to nothing
 * with no configuration missing anywhere.
 */
const withRsc = <T extends Omit<SSRPageServerConfig, (typeof ENGINE_KEYS)[number]>>(
  config: T,
  engine: PageEngine | undefined
): T => {
  if (config.adapters.space.rscData) {
    return config;
  }

  return {
    ...config,
    adapters: {
      ...config.adapters,
      space: {
        ...config.adapters.space,
        rscData: connectorRscData({
          ...(engine?.resolveElement ? { engine: engine.resolveElement } : {}),
          publicDir: config.publicDir,
          // The engine's lookup when it has one (`space.data`), else the files of `dataDir`: a `/data/<file>` provider
          // reads what a function's `ctx.data` reads.
          data: engine?.data ?? (config.dataDir ? dataDirLookup(config.dataDir) : undefined),
          elementTimeoutMs: config.rsc?.elementTimeoutMs,
          deferAfterMs: config.rsc?.deferAfterMs,
          sayFailures: config.devMode === true,
          outbound: { privateOrigins: privateOriginsOf(config.outbound?.privateOrigins) },
          visitorCredentials: config.rsc?.visitorCredentials,
          ...(config.paintedDefaults ? { paintedDefaults: config.paintedDefaults } : {})
        })
      }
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

/**
 * A page server's options once given on their own, and where each is said now: the options every server shares
 * (`MOVED_BASE_OPTIONS`), what its pages read of their people's sessions — made from `auth` and `adapters.users` — and
 * the page's script policy and the plugins it builds, each in its group.
 */
const MOVED_PAGE_OPTIONS: Readonly<Record<string, string>> = {
  ...MOVED_BASE_OPTIONS,
  scriptPolicy: 'security.cspMode',
  trustedTypes: 'security.trustedTypes',
  pluginsCacheDir: 'plugins.cacheDir',
  pluginsTtlMs: 'plugins.ttlMs',
  autoLoadSchemaPlugins: 'plugins.autoLoad',
  authCookie: 'auth.cookie',
  pageAuth: 'auth.pages',
  sessionRenewal: 'auth.renewal',
  signIn: 'adapters.users.providers.plitzi'
};

const PLUGINS_GROUP = ['sources', 'cacheDir', 'ttlMs', 'autoLoad'];

/**
 * Refused rather than ignored: an option given where it was, by an object the types did not see, would leave the
 * server serving its own while the deployment believed its was in force — `plugins` given as the plugins themselves
 * among them.
 */
const refuseMovedPageOptions = (config: object): void => {
  refuseMovedOptions(config, MOVED_PAGE_OPTIONS, 'createServer');
  const plugins: unknown = 'plugins' in config ? config.plugins : undefined;
  const stray =
    typeof plugins === 'object' && plugins !== null
      ? Object.keys(plugins).filter(key => !PLUGINS_GROUP.includes(key))
      : [];
  if (stray.length > 0) {
    throw new Error(
      `plugins is { ${PLUGINS_GROUP.join(', ')} }: ${stray.join(', ')} ${stray.length === 1 ? 'is' : 'are'} not one of them — ` +
        'the plugins it builds are plugins.sources'
    );
  }
};

/**
 * Refused as the server starts rather than sent: a header something else sets, a source no policy takes — each problem
 * named, with what to write instead (`checkResponseHeaders`, `checkContentSecurity`).
 */
const refuseResponseSecurity = (security: ServerConfig['security']): void => {
  // Its old name, refused rather than ignored: the page's policy would keep to the default while the deployment
  // believed its mode was in force.
  if (security && 'scriptPolicy' in security) {
    throw new Error('security.scriptPolicy is security.cspMode: the mode of the whole Content-Security-Policy');
  }

  const problems = [checkResponseHeaders(security?.headers), checkContentSecurity(security?.contentSecurity)].flatMap(
    checked => (checked.ok ? [] : checked.problems)
  );
  if (problems.length > 0) {
    throw new Error(`security is refused: ${problems.join('; ')}`);
  }
};

/** The renewal stage in front of whatever else gates itself, when there is anywhere to renew. */
const withRenewal = (extensions: PipelineExtensions | undefined, url: string | undefined): PipelineExtensions => ({
  ...extensions,
  preAuth: [...(extensions?.preAuth ?? []), ...(url ? [createSessionRenewalStage(url)] : [])]
});

/** Who a request is: the server's own, made from `users` — never given beside it. */
const IDENTITY_ADAPTERS = ['identity', 'getUser', 'authenticate', 'endSession', 'endSessions', 'exchangeCredential'];

/**
 * Refused rather than served: who a request is was given as adapters of its own, which the types no longer take but an
 * object built elsewhere still carries — and a page server would answer it, bypassing `users` and `access`.
 */
const refuseIdentityAdapters = (adapters: object): void => {
  refuseLooseAdapters(adapters, 'createServer');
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
  resolve: ServerAdapters['space']['resolve'],
  tenants: TenantsAdapter | undefined
): PageSpace['resolve'] => {
  if (!tenants) {
    return resolve;
  }

  if (!('withTenants' in resolve)) {
    throw new Error(
      'adapters.tenants needs space.resolve from createSpaceAdapters (@plitzi/sdk-server/spaces), which reads a ' +
        "request's tenant after its space — this one cannot"
    );
  }

  return resolve.withTenants(tenants.directory);
};

/** The auth of `adapters.users`, made with `auth`'s settings — refused when one is given without the other. */
export const authOf = (
  users: UsersAdapter | undefined,
  settings: AuthSettings | undefined,
  redis: RedisConnection | undefined
) => {
  if (users && !settings) {
    throw new Error(
      'adapters.users needs auth: { tokens, secret } beside it — how its credentials are signed (tokens.keys: ' +
        'generateTokenKeys() of @plitzi/sdk-kernel/tokens, kept as a secret; secret: 32 characters or more)'
    );
  }

  if (settings && !users) {
    throw new Error('auth says how the credentials of adapters.users are made: give adapters.users, who signs in');
  }

  return users && settings ? createAuth({ users, ...settings, ...(redis ? { redis } : {}) }) : undefined;
};

export const createServer = (
  { auth: settings, engine, ...config }: ServerConfig,
  given?: PipelineExtensions,
  /** `createPlatform`'s: the auth it made of the same `users` and `auth`, whose sessions its engine tells of an owner. */
  made?: { auth: ReturnType<typeof authOf> }
): SSRServer => {
  refuseLooseEngineConfig(config, 'createServer');
  refuseEngineConfig(config);
  refuseMovedPageOptions(config);
  refuseIdentityAdapters(config.adapters);
  refuseResponseSecurity(config.security);
  const { users, tenants, space: declared, ...rest } = config.adapters;
  // The space as every server reads it (`withSpaceReads`), shared with the engine reading the same.
  const read = withSpaceReads(declared, { redis: config.redis });
  const auth = made ? made.auth : authOf(users, settings, config.redis);
  // What its pages ask of the account flows, said where this server's operator looks when it does not offer one.
  const space = auth
    ? { ...read, document: sayingUnofferedFlows(read.document, auth.api.capabilities, auth.basePath) }
    : read;
  const spaceAdapters: SSRPageAdapters = { ...rest, space: { ...space, resolve: withTenants(space.resolve, tenants) } };
  // Who a request is: its session, a space's own people on their host (each a realm of its own, whose auth answers
  // `/auth/*` there), and what each holds — the roles the space declares first (`declaredAccessOf`), then `users.access`.
  const who =
    auth && users && settings
      ? identityOf({ auth, users, settings, declaredAccess: declaredAccessOf(tenants, space) })
      : undefined;
  const access = who?.access;
  const spaceAccounts = who?.spaceAccounts;
  const providers = users?.providers;
  // What this host answers of its people's sessions, after a space's own (whose `/auth/*` is its own on its host).
  const extensions: PipelineExtensions | undefined = auth
    ? {
        ...given,
        preAuth: [
          ...(spaceAccounts ? [createSpaceAccountsStage(spaceAccounts, auth.basePath)] : []),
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
  const identity: IdentityAdapter = serves
    ? auth.ssrAdapters
    : {
        ...auth.ssrIdentityAdapters,
        endSession: auth.ssrAdapters.endSession,
        endSessions: auth.ssrAdapters.endSessions
      };

  const resolved: SSRPageServerConfig = withRsc(
    {
      ...config,
      authCookie: auth.cookieConfig,
      security: {
        ...config.security,
        crossSiteWrites: {
          ...config.security?.crossSiteWrites,
          origins: [...(config.security?.crossSiteWrites?.origins ?? []), ...auth.platformOrigins]
        }
      },
      ...(serves || settings.pages ? { pageAuth: auth.pageAuth } : {}),
      ...(providers?.plitzi ? { signIn: providers.plitzi } : {}),
      adapters: { ...spaceAdapters, identity: who ? who.through(identity) : identity }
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
