import { accountsProblems, createKvSessions, createMemorySessionKv, flatAccounts } from '@plitzi/sdk-kernel/identity';

import type { UserAccess } from './access';
import type { AccountEventsConfig } from './events';
import type { OAuthProviderConfig, OAuthProviderFactory, SocialAuthAdapters } from './oauth';
import type { SSRSignInConfig } from '../../types';
import type {
  AccountAdapters,
  IdentityAdapters,
  KvSessions,
  SessionKv,
  SessionStore,
  UsersAccounts,
  UsersGrants
} from '@plitzi/sdk-kernel/identity';
import type { Environment } from '@plitzi/sdk-shared';

/**
 * A deployment's people, as the server reaches them: `adapters.users` (RFC 0036). Who they are (`accounts`), where their
 * sessions are kept, the space credentials a request may present instead (`grants`), what they may do on a page
 * (`access`) and what their backend tells as it happens (`events`). How credentials are made — keys, the secret, the
 * cookie, the password policy — is the server's settings (`auth`), not theirs.
 */
export type UsersAdapter = {
  /** Who people are, grouped by what a flow needs: a group absent is a flow not offered (`UsersAccounts`). */
  accounts: UsersAccounts;
  /**
   * Where sessions are kept: any key-value store (`createFileKv`, `createSqliteKv`, a database's, Redis) — never the
   * one a space's code reads — or the deployment's own session tables (`SessionStore`, as `createMysqlStore`
   * answers). None: this process's memory, said once — a restart signs everybody out.
   */
  sessions?: SessionKv | SessionStore;
  /** A space's own credentials, when a request may present one instead of a person's session. */
  grants?: UsersGrants;
  /**
   * What a signed-in person may do here beyond their account's own roles — the roles they hold in the tenant whose page
   * asked, or any the deployment keeps apart. Asked after the session is read.
   */
  access?: UserAccess;
  /**
   * What the accounts' backend tells this server as it happens, signed (`POST <basePath>/events`): an account blocked
   * or deleted there is signed out here at once, one changed keeps its sessions with what it holds now.
   */
  events?: AccountEventsConfig;
  /** Other ways in than a password: OAuth and OpenID Connect providers, an organization's own sign-on (`UsersProviders`). */
  providers?: UsersProviders;
  /**
   * One person of a space, by username or id, as its functions read another (`ctx.visitors.get`): only someone who
   * belongs to it. None, and every account of `accounts` is anyone's to read — its id and username alone.
   */
  visitors?: { find: (spaceId: number, environment: string, who: string | number) => Promise<unknown> };
  /**
   * Spaces that sign their own people in: the `users` of a space in one of its environments, or nothing for one that
   * does not. Each space is a realm of its own — its issuer and its cookie — set apart by the server.
   */
  spaces?: { usersOf: (spaceId: number, environment: Environment) => Promise<UsersAdapter | undefined> };
};

/**
 * Signing in through a provider: the server serves `<basePath>/providers`, `/<id>/login`, `/<id>/callback`, `/sso` and
 * `/continue` (`auth.redirects` says where a flow may land). Who comes back is `linkAccount`'s.
 */
export type UsersProviders = {
  /** The providers this deployment has credentials for, by id — `google`, `github`, or one of `custom`'s. */
  credentials?: Record<string, Partial<OAuthProviderConfig> | undefined>;
  /** Providers the server does not ship, by id: `(config) => OAuthProvider`. */
  custom?: Partial<Record<string, OAuthProviderFactory>>;
} & SocialAuthAdapters & {
    /**
     * A credential the browser got from a provider itself, turned into an account here (`<basePath>/exchange`): only
     * this deployment knows which providers it trusts and that the token was minted for it.
     */
    exchange?: AccountAdapters['exchangeCredential'];
    /** Signing in through another Plitzi by redirect (an OAuth 2.1 authorization server), on a space's own host. */
    plitzi?: SSRSignInConfig;
  };

const isSessionStore = (sessions: SessionKv | SessionStore): sessions is SessionStore => 'saveSession' in sessions;

/** What the auth flows read: the accounts one function per question, their session half answered by `sessions`. */
export type UsersStores = { adapters: IdentityAdapters & AccountAdapters; sessions?: KvSessions };

/**
 * The adapters the flows read off `users` — refused, naming every problem, when a group is half given or nobody could
 * sign in. `warn` says once that the sessions are kept in memory.
 */
export const usersStores = (users: UsersAdapter, warn: (message: string) => void): UsersStores => {
  const { accounts } = users;
  const problems = [
    ...accountsProblems(accounts),
    ...(!accounts.verifyCredentials && !accounts.password && !users.providers
      ? ['users has neither accounts.verifyCredentials, accounts.password nor providers: nobody could sign in']
      : [])
  ];
  if (problems.length > 0) {
    throw new Error(`adapters.users cannot be served:\n- ${problems.join('\n- ')}`);
  }

  const flat = {
    ...flatAccounts(accounts, users.grants),
    ...(users.providers?.exchange ? { exchangeCredential: users.providers.exchange } : {})
  };
  if (users.sessions && isSessionStore(users.sessions)) {
    return { adapters: { ...flat, ...users.sessions } };
  }

  if (!users.sessions) {
    warn(
      '[auth] adapters.users names no sessions: they are kept in this process’s memory — a restart signs everybody out, ' +
        'and each process of a fleet keeps its own. users.sessions takes any key-value store (createSqliteKv, a database’s).'
    );
  }

  const sessions = createKvSessions(users.sessions ?? createMemorySessionKv(), accounts);

  return { adapters: { ...flat, ...sessions }, sessions };
};

/**
 * One account's public face — its id and username, nothing else: by username or id, an active account only. What a
 * space's functions read of another person (`ctx.visitors.get`) when the deployment says nothing of who they are.
 */
export const publicAccountOf =
  (accounts: UsersAccounts) =>
  async (who: string | number): Promise<{ id: number; username: string } | undefined> => {
    const account =
      typeof who === 'number' ? await accounts.findById(who) : await accounts.password?.findByUsername(who);

    return account?.active ? { id: account.id, username: account.username } : undefined;
  };
