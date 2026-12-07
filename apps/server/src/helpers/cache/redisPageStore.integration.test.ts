import { Redis } from 'ioredis';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { createRedisPageStore } from './redisPageStore';

/**
 * Skipped — not failed — on a machine with no Redis: `REDIS_TEST_URL` points it at one, and the default is the port the
 * services compose of plitzi-sdk-server publishes.
 */
const URL = process.env.REDIS_TEST_URL ?? 'redis://127.0.0.1:63790';
const PREFIX = `sdk-server-test:{pages-${process.pid}}:`;

const redis = new Redis(URL, { lazyConnect: true, maxRetriesPerRequest: 1, connectTimeout: 1_500 });
const available = await redis.connect().then(
  () => true,
  () => false
);

const cleared = async (): Promise<void> => {
  const keys = await redis.keys(`${PREFIX}*`);
  if (keys.length > 0) {
    await redis.del(...keys);
  }
};

afterAll(async () => {
  if (available) {
    await cleared();
    await redis.quit();
  }
});

const page = (text: string, renderedAt = 1_000) => ({
  encoding: 'br' as const,
  body: Buffer.from([0, 255, 10, 58, ...Buffer.from(text)]),
  renderedAt,
  // A nonce is base64, which has no `:` — the envelope's separator, also in the body above, which it must not confuse.
  nonce: 'n0nce+/='
});

describe.skipIf(!available)('the Redis page store', () => {
  const store = createRedisPageStore(redis, { prefix: PREFIX });

  beforeEach(cleared);

  it('hands back a page byte for byte, with when it was rendered', async () => {
    await store.set('home', page('home', 1_234), { spaceId: 1, environment: 'production', hostname: 'a.test' }, 60_000);

    expect(await store.get('home')).toEqual(page('home', 1_234));
    expect(await store.get('nowhere')).toBeUndefined();
  });

  // A draft's page with its providers' data is kept for seconds: every replica reads how long with the page.
  it('hands back how long a briefly kept page is kept', async () => {
    await store.set(
      'draft',
      { ...page('draft'), ttlMs: 5_000 },
      { spaceId: 1, environment: 'main', hostname: 'a.test' },
      10_000
    );

    expect(await store.get('draft')).toEqual({ ...page('draft'), ttlMs: 5_000 });
  });

  // An older replica's value, mid-rollout, is not one this store wrote: a miss, and the page rendered — never misread.
  it('reads a value in another envelope as no page', async () => {
    await redis.set(`${PREFIX}page:old`, Buffer.concat([Buffer.from('br:1000:n0nce:'), Buffer.from('body')]));

    expect(await store.get('old')).toBeUndefined();
  });

  it('drops a space’s pages and leaves another’s', async () => {
    await store.set('a', page('a'), { spaceId: 1, environment: 'production', hostname: 'a.test' }, 60_000);
    await store.set('b', page('b'), { spaceId: 2, environment: 'production', hostname: 'b.test' }, 60_000);

    expect(await store.invalidate({ spaceId: 1 })).toBe(1);
    expect(await store.get('a')).toBeUndefined();
    expect(await store.get('b')).toBeDefined();
  });

  it('drops only the environment and the host a filter names', async () => {
    const at = (environment: string, hostname: string) => ({ spaceId: 1, environment, hostname });
    await store.set('prod-a', page('1'), at('production', 'a.test'), 60_000);
    await store.set('prod-b', page('2'), at('production', 'b.test'), 60_000);
    await store.set('staging-a', page('3'), at('staging', 'a.test'), 60_000);

    expect(await store.invalidate({ spaceId: 1, environment: 'production', hostname: 'a.test' })).toBe(1);
    expect(await store.get('prod-b')).toBeDefined();
    expect(await store.get('staging-a')).toBeDefined();
    expect(await store.invalidate({ hostname: 'a.test' })).toBe(1);
    expect(await store.get('prod-b')).toBeDefined();
  });

  it('drops one tenant’s pages, by its slug, and leaves the other tenants’ and the pages of none', async () => {
    const of = (tenant?: string) => ({
      spaceId: 1,
      environment: 'production',
      hostname: 'salons.test',
      ...(tenant ? { tenant } : {})
    });
    await store.set('lola-home', page('1'), of('lola'), 60_000);
    await store.set('lola-book', page('2'), of('lola'), 60_000);
    await store.set('north-home', page('3'), of('north'), 60_000);
    await store.set('home', page('4'), of(), 60_000);

    expect(await store.invalidate({ spaceId: 1, tenant: 'lola' })).toBe(2);
    expect(await store.get('lola-home')).toBeUndefined();
    expect(await store.get('north-home')).toBeDefined();
    expect(await store.get('home')).toBeDefined();
  });

  it('drops everything without a filter', async () => {
    await store.set('a', page('a'), { spaceId: 1, environment: 'production', hostname: 'a.test' }, 60_000);
    await store.set('b', page('b'), { spaceId: 2, environment: 'production', hostname: 'b.test' }, 60_000);

    expect(await store.invalidate()).toBe(2);
    expect(await store.get('b')).toBeUndefined();
  });

  it('lets a page go when its time is up', async () => {
    await store.set('brief', page('brief'), { spaceId: 1, environment: 'production', hostname: 'a.test' }, 50);
    await new Promise(resolve => setTimeout(resolve, 120));

    expect(await store.get('brief')).toBeUndefined();
  });

  const held = async (): Promise<number> =>
    Number((await redis.get(`${PREFIX}bytes:probation`)) ?? 0) +
    Number((await redis.get(`${PREFIX}bytes:protected`)) ?? 0);
  const at = (spaceId: number) => ({ spaceId, environment: 'production', hostname: `${String(spaceId)}.test` });
  // A read marks its page as used without the caller waiting for it: the next step waits for it to be written.
  const read = async (pages: ReturnType<typeof createRedisPageStore>, key: string) => {
    const found = await pages.get(key);
    await vi.waitFor(async () => {
      expect(await redis.zscore(`${PREFIX}protected`, key)).not.toBeNull();
    });

    return found;
  };

  // The Redis a deployment runs holds job queues and sessions too: a cache without a budget there fills it.
  it('drops the oldest pages to stay within the bytes it may hold', async () => {
    const small = createRedisPageStore(redis, { prefix: PREFIX, maxBytes: 100 });
    for (const key of ['first', 'second', 'third']) {
      await small.set(key, page('x'.repeat(30)), at(1), 60_000);
    }

    expect(await redis.exists(`${PREFIX}page:first`)).toBe(0);
    expect(await redis.exists(`${PREFIX}page:third`)).toBe(1);
    expect(await held()).toBeLessThanOrEqual(100);
  });

  // Space 5 was visited once; space 10 just got busy: its pages take the room of the one nobody asks for again.
  it('gives way first with the pages nobody asked for again, whichever space they are of', async () => {
    const small = createRedisPageStore(redis, { prefix: PREFIX, maxBytes: 150 });
    await small.set('busy-home', page('x'.repeat(30)), at(10), 60_000);
    await read(small, 'busy-home');
    await small.set('once', page('x'.repeat(30)), at(5), 60_000);
    for (const key of ['busy-a', 'busy-b', 'busy-c']) {
      await small.set(key, page('x'.repeat(30)), at(10), 60_000);
    }

    expect(await redis.exists(`${PREFIX}page:busy-home`)).toBe(1);
    expect(await redis.exists(`${PREFIX}page:once`)).toBe(0);
  });

  it('protects a page stored again, the sign that it is wanted', async () => {
    await store.set('home', page('home'), at(1), 60_000);
    await store.set('home', page('home'), at(1), 60_000);

    expect(await redis.zscore(`${PREFIX}protected`, 'home')).not.toBeNull();
    expect(await redis.zscore(`${PREFIX}probation`, 'home')).toBeNull();
  });

  it('counts a page stored again once, and gives its bytes back when it is invalidated', async () => {
    await store.set('home', page('home'), at(1), 60_000);
    const once = await held();
    await store.set('home', page('home'), at(1), 60_000);

    expect(once).toBeGreaterThan(0);
    expect(await held()).toBe(once);
    await store.invalidate({ spaceId: 1 });
    expect(await held()).toBe(0);
    expect(await redis.hlen(`${PREFIX}sizes`)).toBe(0);
  });

  it('gives back the bytes of the pages past their TTL as it stores more', async () => {
    await store.set('brief', page('brief'), at(1), 50);
    await new Promise(resolve => setTimeout(resolve, 120));
    await store.set('next', page('next'), at(1), 50);

    expect(await redis.zcard(`${PREFIX}probation`)).toBe(1);
  });

  it('keeps nothing of a page larger than all it may hold', async () => {
    const small = createRedisPageStore(redis, { prefix: PREFIX, maxBytes: 10 });
    await small.set(
      'huge',
      page('x'.repeat(50)),
      { spaceId: 1, environment: 'production', hostname: 'a.test' },
      60_000
    );

    expect(await small.get('huge')).toBeUndefined();
  });

  it('reads a value it did not write as no page', async () => {
    await redis.set(`${PREFIX}page:foreign`, 'not a page');

    expect(await store.get('foreign')).toBeUndefined();
  });
});
