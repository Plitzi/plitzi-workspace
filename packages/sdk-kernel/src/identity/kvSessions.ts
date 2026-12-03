import { createHash } from 'node:crypto';

import type {
  AccountAccess,
  AccountAdapters,
  AccountRecord,
  SessionClient,
  SessionContext,
  SessionSummary
} from './accounts';
import type { Actor, IdentityAdapters } from './identity';
import type { SSRSession } from '../types';

/**
 * A deployment's sessions kept in a key-value store, so its account store says who people are and nothing else.
 *
 * The session half of `AccountAdapters` — saving a pair, finding the account a token belongs to, renewing, signing out,
 * listing and revoking devices — is the same whatever the accounts are: a users table, a customer's API, an identity
 * service. Written by every deployment that kept accounts, it was the larger half of every account store, and a backend
 * reached through an API could not keep it at all: it has its own sessions, not Plitzi's. Here it is the server's.
 *
 * Who a session is — the account and its roles — is read from the accounts once, when the session is made or renewed,
 * and kept with it: a page asks the store, never the accounts. An account the accounts stop answering for, or one made
 * inactive, signs in no more and renews no more; a session already out keeps what it was given until it renews.
 */

/** What these sessions need of a key-value store — `ActionKvAdapter` of `@plitzi/sdk-actions` answers it, any `kv`. */
export interface SessionKv {
  get: (key: string) => Promise<string | undefined>;
  set: (key: string, value: string, ttlSeconds?: number) => Promise<void>;
  delete: (key: string) => Promise<void>;
  /** Atomic: what makes two sessions of one account, saved at once, both kept in its list. */
  increment: (key: string, amount: number, ttlSeconds?: number) => Promise<number>;
  /** Atomic: writes `next` only while the key holds `expected` (nothing, when undefined). */
  swap: (key: string, expected: string | undefined, next: string, ttlSeconds?: number) => Promise<boolean>;
}

/** Who the sessions are of: what the accounts answer, read when a session is made and when it renews. */
export type SessionAccounts = Required<Pick<AccountAdapters, 'findById' | 'loadAccess'>>;

/** The adapters these sessions answer, in place of an account store's. */
export type KvSessions = Pick<IdentityAdapters, 'findAccountByToken'> &
  Required<
    Pick<
      AccountAdapters,
      'saveSession' | 'clearSession' | 'findByRefreshToken' | 'listSessions' | 'revokeSession' | 'revokeOtherSessions'
    >
  > & {
    /** Every session of the account, ended now: how many there were. */
    endAccount: (userId: number) => Promise<number>;
    /**
     * Every live session of the account told again who it is, as the accounts answer now — its roles changed, and a
     * page sees them at once rather than at its next renewal. An account they no longer answer for, or one made
     * inactive, has its sessions ended instead.
     */
    refreshAccount: (userId: number) => Promise<{ refreshed: number; ended: number }>;
  };

/** One session as it is kept: the credentials by their digests, never as they are. */
type StoredSession = {
  id: number;
  userId: number;
  access: string;
  accessExpiresAt: number;
  refresh?: string;
  refreshExpiresAt?: number;
  createdAt: number;
  /** When the session it renews began: what `lifetimes.session` caps. */
  startedAt: number;
  client?: SessionClient;
  /** The account and its access as the accounts answered when the session was made: what a page is told. */
  actor: Omit<Actor, 'id' | 'token' | 'expiresAt' | 'impersonatedBy'>;
};

const PREFIX = 'plitzi:sessions';
const NEXT_ID = `${PREFIX}:next`;
const sessionKey = (id: number): string => `${PREFIX}:session:${String(id)}`;
const accessKey = (digest: string): string => `${PREFIX}:access:${digest}`;
const refreshKey = (digest: string): string => `${PREFIX}:refresh:${digest}`;
const accountKey = (userId: number): string => `${PREFIX}:account:${String(userId)}`;

/** Who a session is, as the accounts answered: what a page is told until the session renews. */
const actorOf = (account: AccountRecord, access: AccountAccess): StoredSession['actor'] => ({
  username: account.username,
  email: account.email,
  verified: account.verified,
  roles: access.roles,
  permissions: access.permissions,
  ...(access.tenants ? { tenants: access.tenants } : {})
});

/** A credential as it is kept: its digest, so what the store holds signs nobody in. */
const digestOf = (credential: string): string => createHash('sha256').update(credential).digest('base64url');

const now = (): number => Math.floor(Date.now() / 1000);

/** Seconds from now until `at`, at least one: a key whose time is up is written gone, never forever. */
const ttlUntil = (at: number): number => Math.max(1, at - now());

const isStoredSession = (value: unknown): value is StoredSession =>
  typeof value === 'object' &&
  value !== null &&
  'id' in value &&
  typeof value.id === 'number' &&
  'userId' in value &&
  typeof value.userId === 'number' &&
  'access' in value &&
  typeof value.access === 'string' &&
  'actor' in value &&
  typeof value.actor === 'object';

const asIds = (value: string | undefined): number[] => {
  if (value === undefined) {
    return [];
  }

  const parsed: unknown = JSON.parse(value);

  return Array.isArray(parsed) ? parsed.filter((id): id is number => typeof id === 'number') : [];
};

/** The sessions of a deployment, kept in `kv`; who each is, read from `accounts`. */
export const createKvSessions = (kv: SessionKv, accounts: SessionAccounts): KvSessions => {
  const read = async (id: number): Promise<StoredSession | undefined> => {
    const value = await kv.get(sessionKey(id));
    if (value === undefined) {
      return undefined;
    }

    const parsed: unknown = JSON.parse(value);

    return isStoredSession(parsed) ? parsed : undefined;
  };

  const idBy = async (key: string): Promise<number | undefined> => {
    const value = await kv.get(key);

    return value === undefined ? undefined : Number(value);
  };

  /** An account's list of sessions, changed as one write — retried while another session of it changes it too. */
  const changeList = async (userId: number, change: (ids: number[]) => number[]): Promise<void> => {
    const key = accountKey(userId);
    for (;;) {
      const held = await kv.get(key);
      const next = change(asIds(held));
      if (await kv.swap(key, held, JSON.stringify(next))) {
        return;
      }
    }
  };

  const end = async (session: StoredSession): Promise<void> => {
    await Promise.all([
      kv.delete(sessionKey(session.id)),
      kv.delete(accessKey(session.access)),
      ...(session.refresh ? [kv.delete(refreshKey(session.refresh))] : [])
    ]);
    await changeList(session.userId, ids => ids.filter(id => id !== session.id));
  };

  const sessionsOf = async (userId: number): Promise<StoredSession[]> => {
    const ids = asIds(await kv.get(accountKey(userId)));
    const held = await Promise.all(ids.map(read));

    return held.filter((session): session is StoredSession => session !== undefined);
  };

  /** The session a credential is, by whichever half the caller holds. */
  const sessionOf = async (target: {
    accessToken?: string;
    refreshToken?: string;
  }): Promise<StoredSession | undefined> => {
    const id = target.accessToken
      ? await idBy(accessKey(digestOf(target.accessToken)))
      : target.refreshToken
        ? await idBy(refreshKey(digestOf(target.refreshToken)))
        : undefined;

    return id === undefined ? undefined : read(id);
  };

  const summaryOf = (session: StoredSession, current: string | undefined): SessionSummary => ({
    id: session.id,
    ...(session.client?.userAgent ? { userAgent: session.client.userAgent } : {}),
    ...(session.client?.ip ? { ip: session.client.ip } : {}),
    ...(session.client?.app ? { app: session.client.app } : {}),
    ...(session.client?.host ? { host: session.client.host } : {}),
    createdAt: session.createdAt,
    expiresAt: session.refreshExpiresAt ?? session.accessExpiresAt,
    current: current !== undefined && session.access === current
  });

  const saveSession = async (userId: number, pair: SSRSession, context?: SessionContext): Promise<void> => {
    const [account, access] = await Promise.all([accounts.findById(userId), accounts.loadAccess(userId)]);
    if (!account) {
      throw new Error(`The accounts answer for no account ${String(userId)}: no session is kept for it`);
    }

    const replaced = context?.replaces ? await sessionOf(context.replaces) : undefined;
    if (replaced) {
      await end(replaced);
    }

    const id = await kv.increment(NEXT_ID, 1);
    const at = now();
    const lastsUntil = pair.refreshExpiresAt ?? pair.expiresAt;
    const session: StoredSession = {
      id,
      userId,
      access: digestOf(pair.token),
      accessExpiresAt: pair.expiresAt,
      ...(pair.refreshToken ? { refresh: digestOf(pair.refreshToken) } : {}),
      ...(pair.refreshExpiresAt === undefined ? {} : { refreshExpiresAt: pair.refreshExpiresAt }),
      createdAt: at,
      startedAt: replaced?.startedAt ?? at,
      ...(context?.client ? { client: context.client } : {}),
      actor: actorOf(account, access)
    };
    await kv.set(sessionKey(id), JSON.stringify(session), ttlUntil(lastsUntil));
    await kv.set(accessKey(session.access), String(id), ttlUntil(pair.expiresAt));
    if (session.refresh) {
      await kv.set(refreshKey(session.refresh), String(id), ttlUntil(lastsUntil));
    }

    // Those found lapsed leave the list — only those: another session made meanwhile is in it, and stays. The list
    // itself never lapses: one gone before a session of it would hide that session from a sign-out everywhere.
    const listed = asIds(await kv.get(accountKey(userId)));
    const held = await Promise.all(listed.map(read));
    const lapsed = new Set(listed.filter((_, index) => held[index] === undefined));
    await changeList(userId, ids => [...ids.filter(other => !lapsed.has(other)), id]);
  };

  return {
    findAccountByToken: async token => {
      const session = await sessionOf({ accessToken: token });

      return session && { id: session.userId, ...session.actor, token, expiresAt: session.accessExpiresAt };
    },

    saveSession,

    clearSession: async target => {
      if (target.accessToken || target.refreshToken) {
        const session = await sessionOf(target);
        if (session) {
          await end(session);
        }

        return;
      }

      if (target.userId !== undefined) {
        const host = target.host?.toLowerCase();
        const sessions = await sessionsOf(target.userId);
        await Promise.all(
          sessions.filter(session => host === undefined || session.client?.host?.toLowerCase() === host).map(end)
        );
      }
    },

    /** The account as the accounts answer now — made inactive since, and it renews no more — with this session's times. */
    findByRefreshToken: async (token): Promise<AccountRecord | undefined> => {
      const session = await sessionOf({ refreshToken: token });
      const account = session && (await accounts.findById(session.userId));

      return (
        session &&
        account && {
          ...account,
          ...(session.refreshExpiresAt === undefined ? {} : { refreshExpiresAt: session.refreshExpiresAt }),
          sessionStartedAt: session.startedAt
        }
      );
    },

    listSessions: async (userId, currentToken) => {
      const current = currentToken ? digestOf(currentToken) : undefined;

      return (await sessionsOf(userId)).map(session => summaryOf(session, current));
    },

    revokeSession: async (userId, sessionId) => {
      const session = await read(sessionId);
      if (!session || session.userId !== userId) {
        return false;
      }

      await end(session);

      return true;
    },

    revokeOtherSessions: async (userId, currentToken) => {
      const current = digestOf(currentToken);
      const others = (await sessionsOf(userId)).filter(session => session.access !== current);
      await Promise.all(others.map(end));

      return others.length;
    },

    endAccount: async userId => {
      const sessions = await sessionsOf(userId);
      await Promise.all(sessions.map(end));

      return sessions.length;
    },

    refreshAccount: async userId => {
      const [sessions, account, access] = await Promise.all([
        sessionsOf(userId),
        accounts.findById(userId),
        accounts.loadAccess(userId)
      ]);
      if (!account?.active) {
        await Promise.all(sessions.map(end));

        return { refreshed: 0, ended: sessions.length };
      }

      await Promise.all(
        sessions.map(session =>
          kv.set(
            sessionKey(session.id),
            JSON.stringify({
              ...session,
              actor: actorOf(account, access)
            } satisfies StoredSession),
            ttlUntil(session.refreshExpiresAt ?? session.accessExpiresAt)
          )
        )
      );

      return { refreshed: sessions.length, ended: 0 };
    }
  };
};
