import { Redis } from 'ioredis';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { redisCacheSharing } from './redisPageStore';
import { sharedUnavailableCopiesOf } from './sharedUnavailableCopies';

import type { RedisConnection } from '@plitzi/sdk-kernel/redis';

/**
 * Skipped — not failed — on a machine with no Redis: `REDIS_TEST_URL` points it at one, and the default is the port the
 * services compose of plitzi-sdk-server publishes.
 */
const URL = process.env.REDIS_TEST_URL ?? 'redis://127.0.0.1:63790';
const PREFIX = `sdk-server-test-${String(process.pid)}:`;

const redis = new Redis(URL, { lazyConnect: true, maxRetriesPerRequest: 1, connectTimeout: 1_500 });
const available = await redis.connect().then(
  () => true,
  () => false
);

// ioredis is the client a deployment hands in.
const connection: RedisConnection = { client: () => redis, prefix: PREFIX };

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

const copy = (spaceId: number, environment = 'production') => ({
  html: `<h1>Back soon, ${String(spaceId)}</h1>`,
  nonce: 'n0nce',
  spaceId,
  environment
});

describe.skipIf(!available)('the unavailable pages every replica shares', () => {
  const copies = sharedUnavailableCopiesOf(connection);

  beforeEach(cleared);

  it('hands back the copy of a host, with what it was drawn of', async () => {
    await copies.keep('cafe.test', copy(1));

    expect(await copies.take('cafe.test')).toEqual(copy(1));
    expect(await copies.take('nowhere.test')).toBeUndefined();
  });

  it('drops the copies of the space, environment and host named, and no other', async () => {
    await copies.keep('cafe.test', copy(1));
    await copies.keep('staging.cafe.test', copy(1, 'staging'));
    await copies.keep('bakery.test', copy(2));

    expect(await copies.drop({ spaceId: 1, environment: 'staging' })).toBe(1);
    expect(await copies.take('staging.cafe.test')).toBeUndefined();
    expect(await copies.take('cafe.test')).toEqual(copy(1));

    expect(await copies.drop({ hostname: 'bakery.test' })).toBe(1);
    expect(await copies.take('bakery.test')).toBeUndefined();
    expect(await copies.take('cafe.test')).toEqual(copy(1));

    expect(await copies.drop()).toBe(1);
    expect(await copies.take('cafe.test')).toBeUndefined();
  });

  // A business's data changing changes nothing of the copy: drawn of the space, not of a tenant.
  it('keeps every copy for a filter on a tenant', async () => {
    await copies.keep('cafe.test', copy(1));

    expect(await copies.drop({ spaceId: 1, tenant: 'lola' })).toBe(0);
    expect(await copies.take('cafe.test')).toEqual(copy(1));
  });

  // A host given to another space since: dropping the first space's copies leaves the copy of the space it serves now.
  it('leaves a host’s copy of the space it serves now', async () => {
    await copies.keep('cafe.test', copy(1));
    await copies.keep('cafe.test', copy(2));

    expect(await copies.drop({ spaceId: 1 })).toBe(0);
    expect(await copies.take('cafe.test')).toEqual(copy(2));
  });

  // What an API that writes the spaces invalidates through (`createCacheInvalidator({ redis })`) drops them too.
  it('goes with the pages of its space through the shared page store', async () => {
    await copies.keep('cafe.test', copy(1));
    await copies.keep('bakery.test', copy(2));

    await redisCacheSharing(connection).store?.invalidate({ spaceId: 1 });

    expect(await copies.take('cafe.test')).toBeUndefined();
    expect(await copies.take('bakery.test')).toEqual(copy(2));
  });
});
