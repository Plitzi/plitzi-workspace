import { createAuthorizer, createKvSessions } from '@plitzi/sdk-kernel/identity';
import { createCarriers, presentedOrigin } from '@plitzi/sdk-kernel/identity';
import { createCsrf } from '@plitzi/sdk-kernel/identity';
import { createIdentity } from '@plitzi/sdk-kernel/identity';
import { createSessionCookies, sessionCookieParams } from '@plitzi/sdk-kernel/identity';
import { createTokens } from '@plitzi/sdk-kernel/tokens';

import { createAuthApi } from './api';
import { createAccountEvents } from './events';
import { applySessionOutcome, authPolicyRules, authRoutes } from './routes';

import type { AuthApiConfig } from './api';
import type { AuthOutcome } from './api';
import type { AccountEventsConfig } from './events';
import type { AccountAdapters, KvSessions, RequestIdentity, SessionKv } from '@plitzi/sdk-kernel/identity';
import type { AuthFailure, AuthPolicy, Requirement } from '@plitzi/sdk-kernel/identity';
import type { CredentialCarrier } from '@plitzi/sdk-kernel/identity';
import type { IdentityAdapters, IdentityConfig } from '@plitzi/sdk-kernel/identity';
import type { CookieSink } from '@plitzi/sdk-kernel/identity';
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

/**
 * Everything a deployment says about its own auth, in one object.
 *
 * The pieces underneath stay exported and composable — a host that wants to build the identity resolver alone, or
 * swap one stage, still can. This exists because assembling them is not where anybody's judgement should go: there
 * is one correct order, and the two facts that appear in more than one place have to agree.
 *
 * The cookie name is the one that mattered. It was stated twice — once for the readers that pull a credential off a
 * request, once for the writers that put it there — and a deployment that changed one and not the other wrote its
 * session under a name nothing read it back from. A session that silently does not exist, from a typo. Here it is
 * said once and both sides derive from it.
 */
/** The adapters `sessions` answers, which an account store given with it leaves out. */
type SessionKeys = keyof KvSessions;

/**
 * Who people are, and nothing of their sessions: the accounts a deployment hands over with `sessions` — a users table,
 * a customer's API. `findById` and `loadAccess` are what a session is told when it is made and renewed.
 */
export type SessionlessAccounts = Omit<IdentityAdapters, 'findAccountByToken'> &
  Omit<AccountAdapters, SessionKeys | 'findById'> &
  Required<Pick<AccountAdapters, 'findById'>>;

/**
 * Where auth reads accounts and keeps sessions: an account store that keeps its sessions itself (`adapters` alone,
 * as `createMysqlStore`), or one that says who people are while `sessions`, any key-value store, keeps the sessions
 * (`createKvSessions`) — what a backend reached through its API needs, whose own sessions are not Plitzi's.
 */
export type AuthStores =
  | {
      /**
       * The stores auth reads and writes. Identity is what the guard needs on every request; the account half is what
       * the `/auth` flows need, and **what is absent decides what this deployment offers** — no `createAccount`, no
       * signup, and the route answers 404 rather than failing at runtime.
       */
      adapters: IdentityAdapters & AccountAdapters;
      sessions?: never;
    }
  | {
      /** Who people are, without their sessions: `verifyCredentials` (or `findByUsername`), `findById`, `loadAccess`. */
      adapters: SessionlessAccounts;
      /**
       * Where the sessions are kept: a key-value store (`createFileKv`, `createSqliteKv`, a database's) of their own,
       * never one a space's code reads. Who a session is — its account and roles — is read from `adapters` as it is
       * made and renewed, and kept with it: a page never waits for the accounts.
       */
      sessions: SessionKv;
    };

export type AuthConfig = AuthStores & AuthOptions;

export interface AuthOptions {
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
  /** This deployment's own hosts and origins, and how it logs a refusal. */
  identity?: IdentityConfig;
  /** Password hashing, token generation, and which flows to offer at all. */
  api?: AuthApiConfig;
  /** Where the `/auth` flows are mounted, so the policy matches the routes. Default `/auth`. */
  basePath?: string;
  /** What a path with no rule of its own requires. Default `actor` — anything unlisted needs a session. */
  fallback?: Requirement;
  /** Extra rules, applied BEFORE the derived `/auth` ones so a deployment can always widen its own surface. */
  rules?: AuthPolicy['rules'];
  /**
   * Cross-site request forgery. **On, and it configures itself** from what is already here: the token secret signs
   * it, the cookie naming above scopes it, and `identity.platformOrigins` says which sites are this deployment's.
   *
   * `false` turns it off, for a deployment that has its own. There is nothing else to say about it, deliberately —
   * every dial this used to have was one more thing to understand before you could start, and none of them had a
   * second answer worth having.
   */
  csrf?: false;
  /**
   * What the accounts' backend tells this server as it happens, signed with `secret` (`POST <basePath>/events`): an
   * account blocked or deleted there has its sessions here ended at once, one whose roles changed is told so in every
   * session it holds. Without it, this server learns of both as a session renews.
   */
  events?: AccountEventsConfig;
}

/** The adapters auth reads, and — given `sessions` — the session store answering their session half. */
const storesOf = (stores: AuthStores): { adapters: IdentityAdapters & AccountAdapters; sessions?: KvSessions } => {
  if (!stores.sessions) {
    return { adapters: stores.adapters };
  }

  const sessions = createKvSessions(stores.sessions, stores.adapters);

  return { adapters: { ...stores.adapters, ...sessions }, sessions };
};

/**
 * The whole auth cycle, wired.
 *
 * ```ts
 * const auth = createAuth({
 *   tokens: { keys, issuer: 'https://acme.test', audience: ['https://api.acme.test'] },
 *   secret,
 *   cookie: { name: 'acme_session' },
 *   adapters: myStore
 * });
 *
 * // guard every request
 * const result = await auth.authorize(req, req.url);
 * // serve the flows
 * for (const { method, path, handler } of auth.routes) { … }
 * ```
 */
export const createAuth = (config: AuthConfig) => {
  if (config.secret.length < 32) {
    throw new Error(
      `createAuth's \`secret\` is ${String(config.secret.length)} characters; it signs the CSRF token, so it takes at ` +
        'least 32 — `openssl rand -base64 48` makes one'
    );
  }

  const tokens = createTokens(config.tokens);
  const { adapters, sessions } = storesOf(config);
  const accountEvents = config.events
    ? createAccountEvents({ config: config.events, adapters, ...(sessions ? { sessions } : {}) })
    : undefined;

  // Both halves of the cookie contract from one source: the readers ask this for the name a credential arrives
  // under, and the writers put it there under the same one.
  const cookieName = (hostname: string): string => sessionCookieParams({ hostname }, config.cookie).name;
  const cookies = createSessionCookies(config.cookie);

  const identity = createIdentity({
    tokens,
    carriers: createCarriers(cookieName),
    presentedOrigin,
    adapters,
    config: config.identity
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
          allowedOrigins: config.identity?.platformOrigins
        });

  const api = createAuthApi({
    tokens,
    identity,
    adapters,
    config: { ...config.api, ...(csrf ? { csrf } : {}) }
  });

  const basePath = config.basePath ?? '/auth';

  const pageAuth: Omit<ServerAuth, 'sessionHintCookie'> = {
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

      const { id, username, email, verified, permissions, roles, token, expiresAt } = resolved.actor;

      return { id, username, email, verified, permissions, roles, token, expiresAt };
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
                permissions: access.permissions
              }
            };
          }
        }
      : {})
  };

  return {
    tokens,
    identity,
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
     * The sites this deployment's own pages are served from (`identity.platformOrigins`): a page server counts their
     * writes as its own (`crossSiteWrites`), as the sign-in check here does.
     */
    platformOrigins: config.identity?.platformOrigins ?? [],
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
    /**
     * One account's public face — its id and username, nothing else: by username or id, an active account only. What a
     * self-hosted space's functions read of another person (`ctx.visitors.get`): every account of its own is its
     * visitor. The platform says its own (`lookups.getVisitor`): only the people of the space being asked.
     */
    publicAccount: async (who: string | number): Promise<{ id: number; username: string } | undefined> => {
      const { findById, findByUsername } = adapters;
      const account = typeof who === 'number' ? await findById?.(who) : await findByUsername?.(who);

      return account?.active ? { id: account.id, username: account.username } : undefined;
    },

    /**
     * WHO a page request carries, and nothing about signing anyone in or out.
     *
     * This is the set a deployment wants when its renderer and its sign-in live in different processes — a page
     * server that must know who is looking at it, while the `/auth` flows are served by an API tier next to it.
     * That shape had no name, so a deployment expressed it by reaching into `ssrAdapters` and lifting two keys out
     * by hand: correct until a third identity adapter appears, which it then silently does not get. A worker takes the
     * same object (`createWorker({ identity })`, `RequestIdentity`), so the two answer who a request is alike.
     *
     * `exchangeCredential` belongs here rather than with the flows: turning a credential a browser already holds
     * into a session is a question about identity, and it is the one the page server itself answers.
     */
    ssrIdentityAdapters: ssrIdentityAdapters satisfies RequestIdentity,

    /**
     * Every adapter a page server asks for, already answered. Spread these into `createServer`'s `adapters`
     * and a rendered page knows who is looking at it, `POST /auth/login` signs them in, `POST /auth/logout` signs
     * them out, and the cookies are written and cleared by the same code that reads them back. A renderer that
     * serves no login of its own wants {@link ssrIdentityAdapters} instead.
     *
     * They exist because the page server speaks in sessions and users while the flows above answer in outcomes,
     * and translating between the two is a step with exactly one right answer — which makes it the server's, not
     * something for every deployment to rediscover.
     */
    ssrAdapters: {
      authenticate: async (credentials: Record<string, string>): Promise<SSRSession | undefined> => {
        const outcome = await api.login(credentials);

        return outcome.ok ? outcome.session : undefined;
      },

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
