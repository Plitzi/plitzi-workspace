import { createAuthorizer } from '@plitzi/sdk-kernel/identity';
import { createCarriers, presentedOrigin } from '@plitzi/sdk-kernel/identity';
import { createCsrf } from '@plitzi/sdk-kernel/identity';
import { createIdentity } from '@plitzi/sdk-kernel/identity';
import { createSessionCookies, sessionCookieParams } from '@plitzi/sdk-kernel/identity';
import { createTokens } from '@plitzi/sdk-kernel/tokens';

import { createAuthApi } from './api';
import { createAccountEvents } from './events';
import { holdSessions } from './heldSessions';
import { applySessionOutcome, authPolicyRules, authRoutes } from './routes';
import { redisRateLimit } from './throttle';
import { publicAccountOf, usersStores } from './users';

import type { AuthApiConfig } from './api';
import type { AuthOutcome } from './api';
import type { UsersAdapter } from './users';
import type { RequestIdentity } from '@plitzi/sdk-kernel/identity';
import type { AuthFailure, AuthPolicy, Requirement } from '@plitzi/sdk-kernel/identity';
import type { CredentialCarrier } from '@plitzi/sdk-kernel/identity';
import type { IdentityConfig } from '@plitzi/sdk-kernel/identity';
import type { CookieSink } from '@plitzi/sdk-kernel/identity';
import type { RedisConnection } from '@plitzi/sdk-kernel/redis';
import type { TokenConfig } from '@plitzi/sdk-kernel/tokens';
import type { SSRAuthCookie } from '@plitzi/sdk-kernel/types';
import type { SSRSession } from '@plitzi/sdk-kernel/types';
import type { ServerAuth, SessionScope, SSRUser } from '@plitzi/sdk-shared';

/**
 * The refusals of a session credential that no renewal brings back: the store has no such session, the account may not
 * sign in, the token was never one this deployment would accept. `expired` is not one — the refresh may still renew it.
 */
const SESSION_OVER: ReadonlySet<AuthFailure> = new Set<AuthFailure>([
  'revoked',
  'outdated',
  'inactive',
  'malformed',
  'issuer-not-allowed'
]);

/** Where a server serves its people's flows — signing in, up, out — when its settings name no other (`basePath`). */
export const DEFAULT_AUTH_BASE_PATH = '/auth';

/**
 * How this deployment makes credentials — settings, not data: its keys and issuer, the secret its CSRF tokens are signed
 * with, its cookies' names, its own hosts, the password policy. Who its people are is `users` (`adapters.users`).
 *
 * The cookie name is the one that mattered. It was stated twice — once for the readers that pull a credential off a
 * request, once for the writers that put it there — and a deployment that changed one and not the other wrote its
 * session under a name nothing read it back from. Here it is said once and both sides derive from it.
 */
export interface AuthSettings {
  /** The keys and the issuer that separate this deployment's credentials from every other's (`TokenKeys`). */
  tokens: TokenConfig;
  /**
   * Signs what this deployment hands a browser for its own use — the CSRF token — and checks it when it comes back.
   * Never a credential: those are `tokens.keys`'. At least 32 characters; every process that checks a write holds it.
   */
  secret: string;
  /**
   * What this deployment calls its session cookies, and where they are scoped. Defaults derive from the request
   * host, which is right for a single-host deployment and wrong the moment an app and an API share a domain.
   */
  cookie?: SSRAuthCookie;
  /**
   * This deployment's own sites. `hosts` serve its pages for every space; `origins` are its own apps — their writes
   * count as this deployment's (CSRF, `crossSiteWrites`), and a space token is accepted from them whatever origins it
   * declares. `allowWithoutOrigin` lets a request with no `Origin` at all carry a space token.
   */
  platform?: { hosts?: string[]; origins?: string[]; allowWithoutOrigin?: boolean };
  /** Hears each space token refused for where it came from — its domain or its origin — with why. */
  log?: (message: string, meta: Record<string, unknown>) => void;
  /**
   * What a password must be, the terms, the second factor's issuer, the sign-in rate limit. How a password is hashed is
   * the accounts' own format (`users.accounts.password.hash` / `verify`), not a setting.
   */
  policy?: Omit<AuthApiConfig, 'hashPassword' | 'verifyPassword'>;
  /**
   * Where every route of a deployment's people is: the flows, a provider's sign-in, `/events`, and a page server's own
   * sign-out (`/logout`, `/logout-everywhere`) and credential exchange (`/exchange`). Default `/auth`.
   */
  basePath?: string;
  /** What a path with no rule of its own requires. Default `actor` — anything unlisted needs a session. */
  fallback?: Requirement;
  /** Extra rules, applied BEFORE the derived `/auth` ones so a deployment can always widen its own surface. */
  rules?: AuthPolicy['rules'];
  /**
   * Where a sign-in through a provider may land (`users.providers`): `callbackBaseUrl` is this deployment's public
   * address, which each provider sends the browser back to (`<callbackBaseUrl><basePath>/<id>/callback`), `default`
   * where a flow ends when it was asked for nowhere, `allowed` the other origins it may name.
   */
  redirects?: { callbackBaseUrl?: string; default?: string; allowed?: string[] };
  /**
   * `false`: this server says who every request is, and serves no `/auth` flow but signing out of its host and taking
   * a credential there — they are served by another (an API of the deployment's own, `mountAuthRoutes`), which
   * `pages` points its pages at, and `renewal.url` its renewal. What a page server whose sign-in lives elsewhere says.
   */
  flows?: false;
  /**
   * What a page server tells its pages about signing in (`server.auth`), so a space that declares no `userProvider`
   * signs in with nothing to declare. Made from `basePath` where this server serves the flows; name it where they are
   * served by another host (`flows: false`). The session hint cookie is added per request, named for the host.
   */
  pages?: Omit<ServerAuth, 'sessionHintCookie'>;
  /**
   * Where a page request whose access cookie has died, while its refresh cookie lives on, is sent to renew before the
   * page is rendered — so the server renders the visitor the browser is about to become, rather than a guest the
   * browser then replaces. The endpoint is `GET <basePath>/refresh`, of this server's flows or of `mountAuthRoutes`
   * wherever they live.
   *
   * On by default where this server serves the flows, at its own `/refresh`. Where another host does (`flows: false`),
   * name it — an absolute URL, on a host sharing the session's cookie domain, or the hint that triggers this never
   * arrives. `false` turns it off.
   */
  renewal?: { url: string } | false;
  /**
   * Cross-site request forgery. **On, and it configures itself** from what is already here: the token secret signs
   * it, the cookie naming above scopes it, and `platform.origins` says which sites are this deployment's.
   * `false` turns it off, for a deployment that has its own.
   */
  csrf?: false;
}

/** The auth of a deployment: its people (`adapters.users`) and how it makes their credentials (`auth`). */
export type AuthConfig = AuthSettings & {
  users: UsersAdapter;
  /**
   * The Redis the deployment's processes share (`redis` of a server's configuration): the sign-in rate limit counts
   * there unless `policy.rateLimit` says otherwise, and a session read is held a few seconds in each process, ended on
   * every one by the revocations said there (`revokeSessions`).
   */
  redis?: RedisConnection;
  /** Where what it would rather say is said — the sessions kept in memory. Default: the console. */
  warn?: (message: string) => void;
};

/**
 * The whole auth cycle, wired — what `createServer` makes of `adapters.users` and `auth`, and what a host serving `/auth`
 * itself (`@plitzi/sdk-server/handlers`) makes of the same two.
 *
 * ```ts
 * const auth = createAuth({
 *   users: { accounts, sessions: createSqliteKv({ file: 'sessions.db' }) },
 *   tokens: { keys, issuer: 'https://acme.test', audience: ['https://api.acme.test'] },
 *   secret,
 *   cookie: { name: 'acme_session' }
 * });
 *
 * // guard every request
 * const result = await auth.authorize(req, req.url);
 * // serve the flows
 * for (const { method, path, handler } of auth.routes) { … }
 * ```
 */
/** The settings as the kernel's identity reads them: this deployment's own sites, and who hears a refusal. */
const identityConfigOf = ({ platform, log }: Pick<AuthSettings, 'platform' | 'log'>): IdentityConfig => ({
  platformHosts: platform?.hosts ?? [],
  platformOrigins: platform?.origins ?? [],
  allowWithoutOrigin: platform?.allowWithoutOrigin ?? false,
  ...(log ? { log } : {})
});

export const createAuth = (config: AuthConfig) => {
  if (config.secret.length < 32) {
    throw new Error(
      `createAuth's \`secret\` is ${String(config.secret.length)} characters; it signs the CSRF token, so it takes at ` +
        'least 32 — `openssl rand -base64 48` makes one'
    );
  }

  const tokens = createTokens(config.tokens);
  const { users } = config;
  const stores = usersStores(users, config.warn ?? (message => console.warn(message)));
  // With a Redis every process hears, a session read is held a few seconds, and every write that ends one says so there.
  const held = config.redis ? holdSessions(stores.adapters, config.redis) : undefined;
  const adapters = held?.adapters ?? stores.adapters;
  const { sessions } = stores;
  const accountEvents = users.events
    ? createAccountEvents({
        config: users.events,
        adapters,
        ...(sessions ? { sessions } : {}),
        ...(held ? { revoked: (userId: number) => held.revoke({ userId }) } : {})
      })
    : undefined;
  /**
   * An account this deployment gave something to hold itself — the owner of a tenant a task created: the sessions it
   * holds read its accounts again (`accounts.loadAccess`), as `account.changed` from the backend makes them, and every
   * process forgets what it held of them. A session store of the deployment's own answers who a session is itself.
   */
  const accountChanged = async (userId: number): Promise<void> => {
    if (!sessions) {
      return;
    }

    await sessions.refreshAccount(userId);
    await held?.revoke({ userId });
  };
  const rateLimit = config.policy?.rateLimit ?? (config.redis ? redisRateLimit(config.redis) : undefined);

  // Both halves of the cookie contract from one source: the readers ask this for the name a credential arrives
  // under, and the writers put it there under the same one.
  const cookieName = (hostname: string): string => sessionCookieParams({ hostname }, config.cookie).name;
  const cookies = createSessionCookies(config.cookie);

  const identity = createIdentity({
    tokens,
    carriers: createCarriers(cookieName),
    presentedOrigin,
    adapters,
    config: identityConfigOf(config)
  });

  /**
   * The hosts this deployment already declared are the ones its own pages are served from, which is exactly the
   * question the sign-in check asks. Taken from there rather than asked for again: two lists that have to agree
   * are two lists that will not.
   */
  const csrf =
    config.csrf === false
      ? undefined
      : createCsrf({
          secret: config.secret,
          cookie: config.cookie,
          allowedOrigins: config.platform?.origins
        });

  const api = createAuthApi({
    tokens,
    identity,
    adapters,
    config: {
      ...config.policy,
      ...(rateLimit ? { rateLimit } : {}),
      ...(users.accounts.password?.hash ? { hashPassword: users.accounts.password.hash } : {}),
      ...(users.accounts.password?.verify ? { verifyPassword: users.accounts.password.verify } : {}),
      ...(csrf ? { csrf } : {})
    }
  });

  const basePath = config.basePath ?? DEFAULT_AUTH_BASE_PATH;

  const pageAuth: Omit<ServerAuth, 'sessionHintCookie'> = config.pages ?? {
    userProvider: 'basic',
    loginUrl: `${basePath}/login`,
    userUrl: `${basePath}/session`,
    logoutUrl: `${basePath}/logout`,
    revokeUrl: `${basePath}/sessions/revoke`,
    ...(api.capabilities.refresh ? { refreshUrl: `${basePath}/refresh` } : {}),
    ...(api.capabilities.mfa ? { mfaUrl: `${basePath}/mfa/complete` } : {})
  };

  const policy: AuthPolicy = {
    rules: [
      ...(config.rules ?? []),
      ...authPolicyRules(basePath),
      // Signed by the backend, which holds no session: the signature is what it presents.
      ...(accountEvents ? [{ match: [`${basePath}/events`], requirement: 'public' as const }] : [])
    ],
    fallback: config.fallback ?? 'actor'
  };

  /**
   * Identity as a page server sees it, kept apart from the sign-in flows so a deployment can take one without the
   * other — see the `ssrIdentityAdapters` note below.
   *
   * `exchangeCredential` is omitted entirely when no exchange adapter was supplied. A key that is present but inert
   * would make the page server advertise `sessionExchangeUrl` for a flow that answers 404 — and a browser-side
   * identity provider handing its credential to an endpoint that is not there fails as a hydration mismatch, which
   * is nowhere near where the mistake was made.
   */
  const ssrIdentityAdapters = {
    accountChanged,
    getUser: async (req: CredentialCarrier, res?: CookieSink): Promise<SSRUser | undefined> => {
      const resolved = await identity.resolveActor(req);
      if (!resolved.ok) {
        // A session cookie over for good is cleared with its hint; one that may still be renewed (`expired`) is left
        // for the renewal, and a bearer header is the caller's own. A store that cannot answer throws before here.
        const fromCookie = !req.headers.authorization?.startsWith('Bearer ') && !!cookies.resolveSessionToken(req);
        if (res && fromCookie && SESSION_OVER.has(resolved.reason)) {
          cookies.clear(req, res);
        }

        return undefined;
      }

      const { id, username, email, verified, permissions, roles, tenants, token, expiresAt } = resolved.actor;

      return {
        id,
        username,
        email,
        verified,
        permissions,
        roles,
        ...(tenants ? { tenants } : {}),
        // An address this server asks to confirm, not confirmed: its pages know who it is, its actions refuse it.
        ...(!verified && api.capabilities.emailVerification ? { confirming: true } : {}),
        token,
        expiresAt
      };
    },

    ...(api.capabilities.exchange
      ? {
          exchangeCredential: async (
            provider: string,
            token: string,
            req: CredentialCarrier
          ): Promise<
            | { ok: true; session: SSRSession; user?: SSRUser }
            | { ok: false; error: string; status?: number; reason?: string }
          > => {
            const result = await api.exchangeAccount(provider, token, req);
            if (!result.ok) {
              return { ok: false, error: result.error, status: result.status, reason: result.reason };
            }

            const { account, access, session } = result;

            return {
              ok: true,
              session,
              user: {
                token: session.token,
                expiresAt: session.expiresAt,
                id: account.id,
                username: account.username,
                email: account.email,
                verified: account.verified,
                roles: access.roles,
                permissions: access.permissions,
                ...(access.tenants ? { tenants: access.tenants } : {})
              }
            };
          }
        }
      : {})
  };

  return {
    tokens,
    identity,
    /** What a person may do beyond their account's roles (`users.access`): the page server asks it after the session. */
    access: users.access,
    api,
    cookies,
    policy,
    /** Where these flows were mounted, so whatever serves them reads it here rather than defaulting to `/auth`
     *  on its own — a host that guessed would serve the routes somewhere the policy above does not guard. */
    basePath,
    /**
     * What a page server tells the pages it renders about these flows (`server.auth`), so a space signs in here with
     * nothing to declare: the HTTP+JSON shape the SDK's `basic` provider speaks, at this `basePath`, with renewal and
     * the second factor only where this deployment offers them.
     */
    pageAuth,
    /** The naming this was built with, so a page server takes it from here instead of being told a second time. */
    cookieConfig: config.cookie,
    /**
     * The sites this deployment's own pages are served from (`platform.origins`): a page server counts their
     * writes as its own (`crossSiteWrites`), as the sign-in check here does.
     */
    platformOrigins: config.platform?.origins ?? [],
    /**
     * Cross-site request forgery: issuing tokens, writing the readable cookie, and the check. `undefined` when the
     * deployment turned it off. The `/auth` routes below already enforce it.
     */
    csrf,
    /** The `/auth` flows as descriptors, ready for whatever serves HTTP here. */
    routes: [
      ...authRoutes({ api, cookies, csrf }),
      ...(accountEvents
        ? [{ method: 'POST' as const, path: '/events', requirement: 'public' as const, handler: accountEvents.handle }]
        : [])
    ],
    /** May this request proceed, and as whom. */
    authorize: createAuthorizer(identity, policy),
    /**
     * Does what a flow's answer says about the cookies — the session, and the CSRF token that has to be re-issued
     * alongside it. Bound to this deployment's `csrf`, so a caller cannot forget to pass it.
     */
    applySession: (req: { hostname: string }, res: CookieSink, outcome: AuthOutcome): void =>
      applySessionOutcome(req, res, outcome, cookies, csrf),
    /** Both halves of a space permission: a global capability, and membership of that space. */
    can: identity.can,
    /** One account's public face, by username or id (`ctx.visitors.get` when the deployment says nothing else). */
    publicAccount: publicAccountOf(users.accounts),
    /**
     * Ends what every process holds of these sessions — `{ userId }`, `{ token }` or `{ all: true }` — for a write the
     * deployment makes outside the flows: its own device list, an admin script. The flows' own writes revoke by
     * themselves. Without `redis` nothing is held, and there is nothing to end.
     */
    revokeSessions: held?.revoke ?? ((): Promise<void> => Promise.resolve()),

    /**
     * WHO a page request carries, and nothing about signing anyone in or out.
     *
     * This is the set a deployment wants when its renderer and its sign-in live in different processes — a page
     * server that must know who is looking at it, while the `/auth` flows are served by an API tier next to it.
     * That shape had no name, so a deployment expressed it by reaching into `ssrAdapters` and lifting two keys out
     * by hand: correct until a third identity adapter appears, which it then silently does not get. A worker takes the
     * same object (`createWorker({ identity: workerIdentity(…) })`, `RequestIdentity`), so the two answer who a request is alike.
     *
     * `exchangeCredential` belongs here rather than with the flows: turning a credential a browser already holds
     * into a session is a question about identity, and it is the one the page server itself answers.
     */
    ssrIdentityAdapters: ssrIdentityAdapters satisfies RequestIdentity,

    /**
     * Every adapter a page server asks for, already answered: who is looking at a page, and ending their sessions on
     * this host — the cookies written and cleared by the same code that reads them back. A renderer that serves no
     * flow of its own wants {@link ssrIdentityAdapters} instead.
     *
     * They exist because the page server speaks in sessions and users while the flows above answer in outcomes,
     * and translating between the two is a step with exactly one right answer — which makes it the server's, not
     * something for every deployment to rediscover.
     */
    ssrAdapters: {
      endSession: async (req: CredentialCarrier): Promise<void> => {
        await api.logout({ accessToken: cookies.resolveSessionToken(req) });
      },

      endSessions: async (req: CredentialCarrier, scope: SessionScope): Promise<boolean> => {
        const resolved = await identity.resolveActor(req);
        if (!resolved.ok) {
          return false;
        }

        await api.revokeSessions(resolved.actor.id, scope, req.hostname);

        return true;
      },
      ...ssrIdentityAdapters
    }
  };
};

export type Auth = ReturnType<typeof createAuth>;
