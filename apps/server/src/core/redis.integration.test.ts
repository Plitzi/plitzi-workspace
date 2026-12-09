import { createServer as createHttpServer } from 'node:http';

import { Redis } from 'ioredis';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { unusedPort } from '@plitzi/sdk-kernel/http';
import { EMPTY_SCHEMA } from '@plitzi/sdk-shared/schema';
import { EMPTY_STYLE_SCHEMA } from '@plitzi/sdk-shared/style';

import { holdSessions } from './auth/heldSessions';
import { redisRateLimit } from './auth/throttle';
import { createServer } from './createServer';
import { createPlatform } from './platform';
import { actions, schema } from './tests/counterSpace';
import { createJsonAdapters } from '../adapters/jsonAdapters';
import { createCacheInvalidator } from '../helpers/cache';
import { redisCacheSharing } from '../helpers/cache/redisPageStore';
import { createRedisDraftStore } from '../modules/ssr/redisDraftStore';

import type { SSRServer } from '../types';
import type { SessionAdapters } from './auth/heldSessions';
import type { Actor } from '@plitzi/sdk-kernel/identity';
import type { RedisConnection } from '@plitzi/sdk-kernel/redis';
import type { Element, OfflineDataRaw, Schema } from '@plitzi/sdk-shared';

/**
 * What a deployment's processes share through `redis`, against a real Redis: two processes are two clients on it, as
 * two replicas are. Skipped — not failed — on a machine with no Redis: `REDIS_TEST_URL` points it at one, and the
 * default is the port the services compose of plitzi-sdk-server publishes. Every key is under this run's prefix, and
 * removed.
 */
const URL = process.env.REDIS_TEST_URL ?? 'redis://127.0.0.1:63790';
const PREFIX = `sdk-server-test:redis-${String(process.pid)}:`;

const connect = async (): Promise<Redis | undefined> => {
  const client = new Redis(URL, { lazyConnect: true, maxRetriesPerRequest: 1, connectTimeout: 1_500 });

  return client.connect().then(
    () => client,
    () => undefined
  );
};

const first = await connect();
const second = first ? await connect() : undefined;
const available = Boolean(first && second);

/** The deployment's Redis as one process sees it. */
const processOn = (client: Redis | undefined): RedisConnection => ({ client: () => client, prefix: PREFIX });
const replicaA = processOn(first);
const replicaB = processOn(second);
const disconnected: RedisConnection = { client: () => undefined, prefix: PREFIX };

afterAll(async () => {
  if (first) {
    const keys = await first.keys(`${PREFIX}*`);
    if (keys.length > 0) {
      await first.del(...keys);
    }
  }

  first?.disconnect();
  second?.disconnect();
});

const offlineData: OfflineDataRaw = { schema, style: EMPTY_STYLE_SCHEMA };
const page = (text: string) => ({
  encoding: 'br' as const,
  body: Buffer.from(text),
  renderedAt: 1_000,
  nonce: 'n0nce'
});

describe.skipIf(!available)('the pages the replicas share', () => {
  it('keeps a page one replica stored for the other, and drops it from a process that only writes the space', async () => {
    const a = redisCacheSharing(replicaA);
    const b = redisCacheSharing(replicaB);
    const heard: string[] = [];
    await b.bus?.subscribe('ssr.cache', message => heard.push(message));
    await a.store?.set(
      'home',
      { ...page('home'), drawnWith: 'b4dge', postponed: { tail: '</body></html>', state: '{"a":1}' } },
      { spaceId: 7, environment: 'production', hostname: 'a.test' },
      60_000
    );

    expect(await b.store?.get('home')).toMatchObject({
      body: Buffer.from('home'),
      drawnWith: 'b4dge',
      nonce: 'n0nce',
      postponed: { tail: '</body></html>', state: '{"a":1}' }
    });

    await createCacheInvalidator({ redis: replicaA }).invalidate({ spaceId: 7 });

    expect(await b.store?.get('home')).toBeUndefined();
    await vi.waitFor(() => {
      expect(heard).toHaveLength(1);
    });
  });
});

// Given `redis` alone, each process kept its pages to itself — reported as shared, never written to Redis: a replica
// started while the space's database was gone failed every page another had just drawn.
describe.skipIf(!available)('a page the replicas share', () => {
  const home: Schema = {
    ...EMPTY_SCHEMA.schema,
    flat: {
      home: {
        id: 'home',
        attributes: { name: 'Home', slug: '', folder: '', default: true },
        definition: { type: 'page', label: 'home', rootId: 'home', items: [], styleSelectors: { base: '' } }
      }
    },
    pages: ['home']
  };
  const space: OfflineDataRaw = { schema: home, style: EMPTY_STYLE_SCHEMA };
  const gone = () => Promise.reject(new Error('the database is gone'));

  it('is served by another replica from Redis, though that one cannot read the space', async () => {
    // A published revision: what a page is kept by.
    const published = {
      offlineData: space,
      deployment: { spaceId: 1, environment: 'production' as const, revision: 1 }
    };
    const drawing = createServer({ redis: replicaA, adapters: createJsonAdapters(published) });
    const adapters = createJsonAdapters(published);
    const blind = createServer({
      redis: replicaB,
      adapters: { ...adapters, space: { ...adapters.space, document: gone, version: gone } }
    });
    const [portA, portB] = [await unusedPort(), await unusedPort()];
    await drawing.listen(portA, '127.0.0.1');
    await blind.listen(portB, '127.0.0.1');
    try {
      const drawn = await fetch(`http://127.0.0.1:${String(portA)}/`);
      await drawn.text();

      expect([drawn.status, drawn.headers.get('x-cache')]).toEqual([200, 'MISS']);

      await vi.waitFor(async () => {
        const kept = await fetch(`http://127.0.0.1:${String(portB)}/`);
        await kept.text();

        expect([kept.status, kept.headers.get('x-cache')]).toEqual([200, 'HIT']);
      });
    } finally {
      await drawing.close();
      await blind.close();
    }
  });
});

// A shell kept without its server provider was its replica's alone: every other replica drew the whole page once more.
describe.skipIf(!available)('a shell the replicas share', () => {
  it('is resumed by another replica with what the provider answers there', async () => {
    let answered = 0;
    const api = createHttpServer((_req, res) => {
      answered++;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ served: `answer-${String(answered)}` }));
    });
    const apiPort = await unusedPort();
    await new Promise<void>(resolve => api.listen(apiPort, '127.0.0.1', resolve));
    const node = (id: string, type: string, items: string[] = [], parentId?: string): Element => ({
      id,
      attributes: {},
      definition: {
        type,
        label: id,
        rootId: 'home',
        items,
        styleSelectors: { base: '' },
        ...(parentId ? { parentId } : {})
      }
    });
    const providers: Schema = {
      ...EMPTY_SCHEMA.schema,
      flat: {
        home: { ...node('home', 'page', ['feed']), attributes: { name: 'Home', slug: '', folder: '', default: true } },
        feed: {
          ...node('feed', 'apiContainer', ['line'], 'home'),
          attributes: { query: `http://127.0.0.1:${String(apiPort)}/feed` },
          definition: { ...node('feed', 'apiContainer', ['line'], 'home').definition, runtime: 'server' }
        },
        line: { ...node('line', 'text', [], 'feed'), attributes: { content: 'A line' } }
      },
      pages: ['home'],
      rsc: { enabled: true }
    };
    const published = {
      offlineData: { schema: providers, style: EMPTY_STYLE_SCHEMA },
      deployment: { spaceId: 2, environment: 'production' as const, revision: 1 }
    };
    const options = { outbound: { privateOrigins: [`http://127.0.0.1:${String(apiPort)}`] } };
    const drawing = createServer({ redis: replicaA, adapters: createJsonAdapters(published), ...options });
    const other = createServer({ redis: replicaB, adapters: createJsonAdapters(published), ...options });
    const [portA, portB] = [await unusedPort(), await unusedPort()];
    await drawing.listen(portA, '127.0.0.1');
    await other.listen(portB, '127.0.0.1');
    try {
      const drawn = await fetch(`http://127.0.0.1:${String(portA)}/`);
      await drawn.text();

      expect(drawn.headers.get('x-cache')).toBe('MISS');

      await vi.waitFor(async () => {
        const resumed = await fetch(`http://127.0.0.1:${String(portB)}/`);
        const html = await resumed.text();

        expect(resumed.headers.get('x-cache')).toBe('HIT');
        expect(html).toContain('data-plitzi-el="line"');
        expect(html).toContain(`"served":"answer-${String(answered)}"`);
      });
      expect(answered).toBeGreaterThanOrEqual(2);
    } finally {
      await drawing.close();
      await other.close();
      await new Promise(resolve => api.close(resolve));
    }
  });
});

describe.skipIf(!available)('the drafts a preview shows', () => {
  const draft = { schema, style: EMPTY_STYLE_SCHEMA } as OfflineDataRaw;

  it('opens on another replica than the one that minted it, once', async () => {
    await createRedisDraftStore(replicaA).put('one-shot', draft, { ttlMs: 60_000, spaceId: 3 });
    const other = createRedisDraftStore(replicaB);

    expect(await other.take('one-shot')).toEqual({ data: draft, reusable: false, spaceId: 3 });
    expect(await other.take('one-shot')).toBeUndefined();
  });

  it('keeps a reusable one until it is dropped', async () => {
    const store = createRedisDraftStore(replicaA);
    await store.put('session', draft, { ttlMs: 60_000, spaceId: 3, reusable: true, inspected: true });

    expect(await store.take('session')).toEqual({ data: draft, reusable: true, spaceId: 3, inspected: true });
    expect(await store.take('session')).toBeDefined();
    await store.drop('session');
    expect(await store.take('session')).toBeUndefined();
  });

  it('answers no draft for one it cannot read, and forgets it', async () => {
    await first?.set(`${PREFIX}draft:broken`, '{not json');

    expect(await createRedisDraftStore(replicaA).take('broken')).toBeUndefined();
    expect(await first?.get(`${PREFIX}draft:broken`)).toBeNull();
  });

  it('refuses a preview while Redis is not connected, rather than minting a link that shows nothing', async () => {
    await expect(createRedisDraftStore(disconnected).put('lost', draft, { ttlMs: 60_000, spaceId: 3 })).rejects.toThrow(
      'A draft preview needs Redis, which is not connected'
    );
  });
});

describe.skipIf(!available)('the sign-in rate limit', () => {
  it('holds one count between the replicas', async () => {
    const a = redisRateLimit(replicaA);
    const b = redisRateLimit(replicaB);
    const attempt = { action: 'login' as const, key: `ada-${String(Date.now())}` };
    for (let i = 0; i < 5; i++) {
      await a(attempt);
      await b(attempt);
    }

    expect(await a(attempt)).toMatchObject({ allowed: false });
  });

  it('counts in this process while Redis is not connected, rather than refusing or letting everything through', async () => {
    const limit = redisRateLimit(disconnected);
    const attempt = { action: 'login' as const, key: 'grace' };
    const verdicts = [];
    for (let i = 0; i < 11; i++) {
      verdicts.push(await limit(attempt));
    }

    expect(verdicts.slice(0, 10).every(verdict => verdict.allowed)).toBe(true);
    expect(verdicts[10]).toMatchObject({ allowed: false });
  });
});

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

/** An accounts' store that counts its session reads: what a held read spares it. */
const sessionStore = () => {
  const reads = vi.fn((token: string): Promise<Actor | undefined> => Promise.resolve(actor(1, token)));
  const cleared = vi.fn(() => Promise.resolve());
  const adapters = {
    findAccountByToken: reads,
    clearSession: cleared,
    saveSession: () => Promise.resolve(),
    loadAccess: () => Promise.resolve({ roles: [], permissions: [] })
  } satisfies SessionAdapters;

  return { reads, cleared, adapters };
};

/** A holder that hears the bus: its first read is held only once its subscription is confirmed. */
const hearing = async (held: ReturnType<typeof holdSessions>, reads: ReturnType<typeof vi.fn>, token: string) => {
  await vi.waitFor(async () => {
    reads.mockClear();
    await held.adapters.findAccountByToken(token);
    await held.adapters.findAccountByToken(token);
    expect(reads).toHaveBeenCalledTimes(1);
  });
};

describe.skipIf(!available)('session reads, held while every revocation is heard', () => {
  it('answers a session from the process for a few seconds, reading the store once', async () => {
    const { reads, adapters } = sessionStore();

    await hearing(holdSessions(adapters, replicaA), reads, 'held');
  });

  it('forgets on every replica a session one of them revoked', async () => {
    const a = sessionStore();
    const b = sessionStore();
    const heldA = holdSessions(a.adapters, replicaA);
    const heldB = holdSessions(b.adapters, replicaB);
    await hearing(heldB, b.reads, 'shared');

    await heldA.revoke({ token: 'shared' });

    await vi.waitFor(async () => {
      b.reads.mockClear();
      await heldB.adapters.findAccountByToken('shared');
      expect(b.reads).toHaveBeenCalledTimes(1);
    });
  });

  it('revokes what a flow ended — a sign-out — on every replica', async () => {
    const a = sessionStore();
    const b = sessionStore();
    const heldA = holdSessions(a.adapters, replicaA);
    const heldB = holdSessions(b.adapters, replicaB);
    await hearing(heldB, b.reads, 'signed-out');

    await heldA.adapters.clearSession({ userId: 1 });

    expect(a.cleared).toHaveBeenCalledWith({ userId: 1 });
    await vi.waitFor(async () => {
      b.reads.mockClear();
      await heldB.adapters.findAccountByToken('signed-out');
      expect(b.reads).toHaveBeenCalledTimes(1);
    });
  });

  it('holds nothing while Redis is not connected: every read asks the store', async () => {
    const { reads, adapters } = sessionStore();
    const held = holdSessions(adapters, disconnected);

    await held.adapters.findAccountByToken('unheld');
    await held.adapters.findAccountByToken('unheld');

    expect(reads).toHaveBeenCalledTimes(2);
  });

  it('holds no miss: a session made a moment later is found', async () => {
    const { reads, adapters } = sessionStore();
    const held = holdSessions(adapters, replicaA);
    await hearing(held, reads, 'warm');
    reads.mockResolvedValueOnce(undefined);

    expect(await held.adapters.findAccountByToken('later')).toBeUndefined();
    expect(await held.adapters.findAccountByToken('later')).toMatchObject({ token: 'later' });
  });
});

describe.skipIf(!available)('two replicas of a space’s server on one Redis', () => {
  let a: SSRServer;
  let b: SSRServer;
  let portA: number;
  let portB: number;

  const replica = (redis: RedisConnection) =>
    createPlatform({
      redis,
      adapters: {
        ...createJsonAdapters({ offlineData }),
        space: {
          ...createJsonAdapters({ offlineData }).space,
          action: (_spaceId, actionId) => Promise.resolve(actions.find(entry => entry.id === actionId))
        }
      },
      action: { jobs: false }
    });

  beforeAll(async () => {
    portA = await unusedPort();
    portB = await unusedPort();
    a = replica(replicaA);
    b = replica(replicaB);
    await a.listen(portA, '127.0.0.1');
    await b.listen(portB, '127.0.0.1');
  });

  afterAll(async () => {
    await a.close();
    await b.close();
  });

  const bump = async (port: number): Promise<unknown> => {
    const answer = await fetch(`http://127.0.0.1:${String(port)}/_action`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ actionId: 'bump', input: {} })
    });

    return ((await answer.json()) as { output?: { value?: unknown } }).output?.value;
  };

  it('counts one counter between them: the actions’ kv is the Redis', async () => {
    const before = Number(await bump(portA));

    expect(await bump(portA)).toBe(before + 1);
    expect(await bump(portB)).toBe(before + 2);
  });
});
