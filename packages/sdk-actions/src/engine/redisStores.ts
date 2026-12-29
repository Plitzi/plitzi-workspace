import { redisClientOf, redisPrefixOf, redisPubSubOf } from '@plitzi/sdk-kernel/redis';

import { createRedisKv } from './runtime/redisKv';

import type { RenderShareStore } from './runtime/renderShare';
import type { ActionKvAdapter } from './types';
import type { RedisConnection } from '@plitzi/sdk-kernel/redis';
import type { PubSubAdapter } from '@plitzi/sdk-shared';

/** One `kv` per connection, so the runs and the realtime channels of a process share it. */
const kvs = new WeakMap<RedisConnection, ActionKvAdapter>();

/**
 * The actions' `kv` in the deployment's Redis (`redis`), under `<prefix>kv:`. A Redis not connected is waited for
 * a few seconds (`patientKv`), then fails the step that reads it — a rate limit that stops limiting and a retried webhook that charges twice are what a silent miss would be.
 */
export const redisKvOf = (redis: RedisConnection): ActionKvAdapter => {
  const existing = kvs.get(redis);
  if (existing) {
    return existing;
  }

  const kv = {
    ...createRedisKv(() => redisClientOf(redis, "The actions' key/value store"), {
      prefix: `${redisPrefixOf(redis)}kv:`
    }),
    ...(redis.back ? { back: redis.back } : {})
  };
  kvs.set(redis, kv);

  return kv;
};

/** The realtime channels across every replica, under `<prefix>rt:`: refused while Redis is not connected. */
export const redisRealtimeOf = (redis: RedisConnection): PubSubAdapter =>
  redisPubSubOf(redis, 'rt:', 'A realtime channel');

/**
 * The answers of renders whose trigger reuses them (`cacheSeconds`), shared by every replica under `<prefix>render:`,
 * each with its own end. Best-effort: Redis not connected, or a value it cannot read back, is no answer kept — the
 * render runs where it was asked, as it would with no store.
 */
export const redisRenderStoreOf = (redis: RedisConnection): RenderShareStore => {
  const prefix = `${redisPrefixOf(redis)}render:`;

  return {
    get: async key => {
      const client = redis.client();
      const raw = client ? await client.get(`${prefix}${key}`) : null;
      if (!raw) {
        return undefined;
      }

      const kept = JSON.parse(raw) as { value?: unknown; expiresAt?: unknown };

      return typeof kept.expiresAt === 'number' ? { value: kept.value, expiresAt: kept.expiresAt } : undefined;
    },
    set: async (key, value, ttlMs) => {
      const client = redis.client();
      if (!client || ttlMs <= 0) {
        return;
      }

      const body = JSON.stringify({ value, expiresAt: Date.now() + ttlMs });
      // Whole seconds, rounded up: the answer's own end (`expiresAt`) is what a reader holds it to.
      await client.set(`${prefix}${key}`, body, 'EX', Math.ceil(ttlMs / 1000));
    }
  };
};
