import { serverLog } from '@plitzi/sdk-kernel/log';
import { redisClientOf, redisPrefixOf, redisSubscriberOf } from '@plitzi/sdk-kernel/redis';
import { isRecord } from '@plitzi/sdk-shared/helpers';

import type { AccountAdapters, Actor, IdentityAdapters } from '@plitzi/sdk-kernel/identity';
import type { RedisConnection } from '@plitzi/sdk-kernel/redis';

/** What a revocation names: one account's sessions, one credential, or every session a process holds. */
export type SessionRevocation = { userId: number } | { token: string } | { all: true };

/** How long a session read is answered from a process. */
export const HELD_SESSION_MS = 5000;
/** Sessions held at once in a process. */
export const HELD_SESSIONS = 10_000;

const LABEL = 'auth';

type HeldEntry = { until: number; actor: Promise<Actor | undefined>; userId?: number };

/** What the flows read and write of the accounts and their sessions (`usersStores`). */
export type SessionAdapters = IdentityAdapters & AccountAdapters;

const revocationOf = (raw: string): SessionRevocation | undefined => {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return undefined;
  }

  if (!isRecord(value)) {
    return undefined;
  }

  if (value.all === true) {
    return { all: true };
  }

  if (typeof value.userId === 'number') {
    return { userId: value.userId };
  }

  return typeof value.token === 'string' ? { token: value.token } : undefined;
};

/** Which sessions a cleared pair names: its account, its credential, or — by its refresh token alone — any. */
const clearedOf = (target: Parameters<AccountAdapters['clearSession']>[0]): SessionRevocation => {
  if (target.userId !== undefined) {
    return { userId: target.userId };
  }

  return target.accessToken ? { token: target.accessToken } : { all: true };
};

/**
 * Session reads held for a few seconds in this process, and the revocations that end them on every process sharing the
 * deployment's Redis.
 *
 * Every signed-in request reads its session — a query to the accounts' store before anything else the page asks. A read
 * is held `HELD_SESSION_MS` only while this process hears every revocation said on the bus: not until its subscription
 * is confirmed, and not while its connection is down — a revocation said meanwhile would never arrive, so everything
 * held goes, and every read asks the store again until it is back. A miss is not held: a session made a moment later is
 * found.
 *
 * The flows' own writes revoke what they end — a sign-out, a session ended from the device list, a renewal or a sign-in
 * (which may end the account's oldest sessions), an account blocked, deleted, renamed, confirmed or given other roles. A write the deployment makes outside them says so with `revoke`.
 */
export const holdSessions = (
  adapters: SessionAdapters,
  redis: RedisConnection
): { adapters: SessionAdapters; revoke: (revocation: SessionRevocation) => Promise<void> } => {
  const channel = `${redisPrefixOf(redis)}sessions:revoked`;
  const held = new Map<string, HeldEntry>();
  let hearing = false;
  let listening = false;

  const forget = (revocation: SessionRevocation): void => {
    if ('all' in revocation) {
      held.clear();

      return;
    }

    if ('token' in revocation) {
      held.delete(revocation.token);

      return;
    }

    // A read still in flight could be that account's: it goes too.
    for (const [token, entry] of held) {
      if (entry.userId === undefined || entry.userId === revocation.userId) {
        held.delete(token);
      }
    }
  };

  const deaf = (): void => {
    hearing = false;
    held.clear();
  };

  const subscribe = (subscriber: ReturnType<typeof redisSubscriberOf>): void => {
    subscriber.subscribe(channel).then(
      () => {
        hearing = true;
      },
      (error: unknown) => {
        deaf();
        serverLog.warn(LABEL, 'Not subscribed to session revocations; sessions are read from the store:', error);
      }
    );
  };

  const listen = (): void => {
    const client = redis.client();
    if (listening || !client) {
      return;
    }

    listening = true;
    let subscriber: ReturnType<typeof redisSubscriberOf>;
    try {
      subscriber = redisSubscriberOf(client);
    } catch (error) {
      // Never subscribed, never hearing: every session is read from the store, as without Redis at all.
      serverLog.warn(LABEL, 'Not subscribed to session revocations; sessions are read from the store:', error);

      return;
    }

    subscriber.on('message', (from, raw) => {
      if (from === channel) {
        // A message it cannot read could be the revocation it was meant to be: everything held goes.
        forget(revocationOf(raw) ?? { all: true });
      }
    });
    subscriber.on('close', deaf);
    subscriber.on('reconnecting', deaf);
    // Subscribed again once the connection is back, and hearing only after that.
    subscriber.on('ready', () => subscribe(subscriber));
    subscribe(subscriber);
  };

  const findAccountByToken = (token: string): Promise<Actor | undefined> => {
    listen();
    if (!hearing) {
      return adapters.findAccountByToken(token);
    }

    const now = Date.now();
    const known = held.get(token);
    if (known && known.until > now) {
      return known.actor;
    }

    const actor = adapters.findAccountByToken(token);
    const entry: HeldEntry = { until: now + HELD_SESSION_MS, actor };
    held.delete(token);
    held.set(token, entry);
    actor.then(
      found => {
        if (!found) {
          held.delete(token);

          return;
        }

        entry.userId = found.id;
      },
      () => {
        held.delete(token);
      }
    );
    for (const oldest of held.keys()) {
      if (held.size <= HELD_SESSIONS) {
        break;
      }

      held.delete(oldest);
    }

    return actor;
  };

  /**
   * Forgotten here now, and on every other process when it hears the bus. A bus that cannot be told is said in the log:
   * the other processes forget within `HELD_SESSION_MS`, when what they hold expires.
   */
  const revoke = async (revocation: SessionRevocation): Promise<void> => {
    forget(revocation);
    try {
      await redisClientOf(redis, 'Telling the other processes of a session revocation').publish(
        channel,
        JSON.stringify(revocation)
      );
    } catch (error) {
      serverLog.warn(
        LABEL,
        `A session revocation reached only this process; the others keep it up to ${String(HELD_SESSION_MS / 1000)} s:`,
        error
      );
    }
  };

  /** The write, then what it ended revoked — a write that failed ended nothing. */
  const revoking =
    <Args extends unknown[], R>(write: (...args: Args) => Promise<R>, ended: (...args: Args) => SessionRevocation) =>
    async (...args: Args): Promise<R> => {
      const result = await write(...args);
      await revoke(ended(...args));

      return result;
    };

  const {
    saveSession,
    clearSession,
    revokeSession,
    revokeOtherSessions,
    setStatus,
    setRoles,
    setVerified,
    deleteAccount,
    updateAccount
  } = adapters;
  const byAccount = (userId: number): SessionRevocation => ({ userId });

  return {
    adapters: {
      ...adapters,
      findAccountByToken,
      // A renewal replaces the credential it was given, and a sign-in may end the account's oldest sessions (a store
      // that keeps a few per account): what the account held is read again, wherever it was held.
      saveSession: revoking(saveSession, byAccount),
      clearSession: revoking(clearSession, clearedOf),
      ...(revokeSession ? { revokeSession: revoking(revokeSession, byAccount) } : {}),
      ...(revokeOtherSessions ? { revokeOtherSessions: revoking(revokeOtherSessions, byAccount) } : {}),
      // What a session answers is the account as it was read: blocked, deleted, renamed, confirmed or given other roles,
      // it is read again.
      ...(setStatus ? { setStatus: revoking(setStatus, byAccount) } : {}),
      ...(setVerified ? { setVerified: revoking(setVerified, byAccount) } : {}),
      ...(setRoles ? { setRoles: revoking(setRoles, byAccount) } : {}),
      ...(deleteAccount ? { deleteAccount: revoking(deleteAccount, byAccount) } : {}),
      ...(updateAccount ? { updateAccount: revoking(updateAccount, byAccount) } : {})
    },
    revoke
  };
};
