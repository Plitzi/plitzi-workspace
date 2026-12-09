import { describe, expect, it, vi } from 'vitest';

import { HELD_SESSION_MS, holdSessions } from './heldSessions';

import type { SessionAdapters } from './heldSessions';
import type { Actor } from '@plitzi/sdk-kernel/identity';
import type { RedisClient, RedisConnection, RedisSubscriber } from '@plitzi/sdk-kernel/redis';

type Listener = (...args: string[]) => void;

/** One Redis bus, and a client per process on it: what each listens to, and its connection going down and back. */
const fakeRedis = () => {
  const connections: { channels: Set<string>; listeners: Map<string, Listener[]> }[] = [];
  const clientOf = (): { client: RedisClient; emit: (event: string) => void } => {
    const connection = { channels: new Set<string>(), listeners: new Map<string, Listener[]>() };
    connections.push(connection);
    const subscriber: RedisSubscriber = {
      subscribe: channel => {
        connection.channels.add(channel);

        return Promise.resolve();
      },
      unsubscribe: channel => {
        connection.channels.delete(channel);

        return Promise.resolve();
      },
      // Each event's listener takes its own arguments (`error` an Error); the fake calls them with what each event says.
      on: (event: string, listener: (...args: never[]) => void) => {
        connection.listeners.set(event, [...(connection.listeners.get(event) ?? []), listener as Listener]);
      }
    };
    const client: RedisClient = {
      get: () => Promise.resolve(null),
      getBuffer: () => Promise.resolve(null),
      set: () => Promise.resolve('OK'),
      del: () => Promise.resolve(0),
      eval: () => Promise.resolve(null),
      publish: (channel, message) => {
        connections
          .filter(entry => entry.channels.has(channel))
          .forEach(entry => entry.listeners.get('message')?.forEach(listener => listener(channel, message)));

        return Promise.resolve(1);
      },
      duplicate: () => subscriber
    };

    return { client, emit: event => connection.listeners.get(event)?.forEach(listener => listener()) };
  };

  return { clientOf };
};

const actor = (id: number, token: string): Actor => ({
  id,
  username: `user-${String(id)}`,
  email: `user-${String(id)}@example.com`,
  verified: true,
  roles: [],
  permissions: [],
  token,
  expiresAt: Math.round(Date.now() / 1000) + 3600
});

const store = (userId = 1) => {
  const reads = vi.fn((token: string): Promise<Actor | undefined> => Promise.resolve(actor(userId, token)));
  const adapters = {
    findAccountByToken: reads,
    clearSession: vi.fn(() => Promise.resolve()),
    saveSession: vi.fn(() => Promise.resolve()),
    loadAccess: () => Promise.resolve({ roles: [], permissions: [] }),
    setStatus: vi.fn(() => Promise.resolve()),
    setVerified: vi.fn(() => Promise.resolve())
  } satisfies SessionAdapters;

  return { reads, adapters };
};

/** Two reads of `token` within the hold: how many reached the store. */
const readsOf = async (
  held: ReturnType<typeof holdSessions>,
  reads: ReturnType<typeof store>['reads'],
  token: string
) => {
  reads.mockClear();
  await held.adapters.findAccountByToken(token);
  await held.adapters.findAccountByToken(token);

  return reads.mock.calls.length;
};

/** A holder on its own process of the bus, hearing it once its first read has subscribed. */
const holderOn = async (bus: ReturnType<typeof fakeRedis>, userId = 1) => {
  const { client, emit } = bus.clientOf();
  const redis: RedisConnection = { client: () => client, prefix: 'test:' };
  const { reads, adapters } = store(userId);
  const held = holdSessions(adapters, redis);
  await held.adapters.findAccountByToken('warm-up');
  await Promise.resolve();

  return { held, reads, adapters, emit };
};

describe('holdSessions', () => {
  it('reads a session once while it hears the bus, and again once the hold is over', async () => {
    vi.useFakeTimers();
    const { held, reads } = await holderOn(fakeRedis());

    expect(await readsOf(held, reads, 'a')).toBe(1);
    vi.advanceTimersByTime(HELD_SESSION_MS + 1);
    expect(await readsOf(held, reads, 'a')).toBe(1);
    vi.useRealTimers();
  });

  it('forgets on another process a session revoked on one', async () => {
    const bus = fakeRedis();
    const one = await holderOn(bus);
    const other = await holderOn(bus);
    await readsOf(other.held, other.reads, 'shared');

    await one.held.revoke({ token: 'shared' });

    expect(await readsOf(other.held, other.reads, 'shared')).toBe(1);
  });

  it('forgets an account’s sessions when it is blocked, and the credential a renewal replaced', async () => {
    const bus = fakeRedis();
    const one = await holderOn(bus, 4);
    const other = await holderOn(bus, 4);
    await readsOf(other.held, other.reads, 'blocked');

    await one.held.adapters.setStatus?.(4, 'blocked');
    expect(one.adapters.setStatus).toHaveBeenCalledWith(4, 'blocked');
    expect(await readsOf(other.held, other.reads, 'blocked')).toBe(1);

    await one.held.adapters.saveSession(4, { token: 'next', expiresAt: 0 }, { replaces: { accessToken: 'blocked' } });
    expect(await readsOf(other.held, other.reads, 'blocked')).toBe(1);
  });

  it('reads an account again once its address is confirmed: what a session answers says it is verified', async () => {
    const bus = fakeRedis();
    const one = await holderOn(bus, 4);
    const other = await holderOn(bus, 4);
    await readsOf(other.held, other.reads, 'confirming');

    await one.held.adapters.setVerified?.(4, true);

    expect(one.adapters.setVerified).toHaveBeenCalledWith(4, true);
    expect(await readsOf(other.held, other.reads, 'confirming')).toBe(1);
  });

  it('holds nothing while its connection is down, and holds again once it is back', async () => {
    const { held, reads, emit } = await holderOn(fakeRedis());
    expect(await readsOf(held, reads, 'b')).toBe(1);

    emit('reconnecting');
    expect(await readsOf(held, reads, 'b')).toBe(2);

    emit('ready');
    await Promise.resolve();
    expect(await readsOf(held, reads, 'b')).toBe(1);
  });

  it('reads every session from the store when it cannot listen, and refuses none for it', async () => {
    const { reads, adapters } = store();
    const { client } = fakeRedis().clientOf();
    const deaf: RedisClient = {
      ...client,
      duplicate: () => {
        throw new Error('no connection to spare');
      }
    };
    const held = holdSessions(adapters, { client: () => deaf });

    expect(await readsOf(held, reads, 'd')).toBe(2);
  });

  it('holds nothing without a client, and refuses no read for it', async () => {
    const { reads, adapters } = store();
    const held = holdSessions(adapters, { client: () => undefined });

    expect(await readsOf(held, reads, 'c')).toBe(2);
  });

  it('leaves out a write the accounts do not offer', () => {
    const { adapters } = store();
    const { setStatus: _setStatus, ...withoutStatus } = adapters;
    const held = holdSessions(withoutStatus, { client: () => undefined });

    expect(held.adapters.setStatus).toBeUndefined();
    expect(held.adapters.revokeSession).toBeUndefined();
  });
});
