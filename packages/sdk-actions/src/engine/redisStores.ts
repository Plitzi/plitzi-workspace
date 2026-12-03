import { redisClientOf, redisPrefixOf, redisPubSubOf } from '@plitzi/sdk-kernel/redis';

import { createRedisKv } from './runtime/redisKv';

import type { ActionKvAdapter } from './types';
import type { RedisConnection } from '@plitzi/sdk-kernel/redis';
import type { PubSubAdapter } from '@plitzi/sdk-shared';

/** One `kv` per connection, so the runs and the realtime channels of a process share it. */
const kvs = new WeakMap<RedisConnection, ActionKvAdapter>();

/**
 * The actions' `kv` in the deployment's Redis (`redis`), under `<prefix>kv:`. A Redis not connected fails the step that
 * reads it — a rate limit that stops limiting and a retried webhook that charges twice are what a silent miss would be.
 */
export const redisKvOf = (redis: RedisConnection): ActionKvAdapter => {
  const existing = kvs.get(redis);
  if (existing) {
    return existing;
  }

  const kv = createRedisKv(() => redisClientOf(redis, "The actions' key/value store"), {
    prefix: `${redisPrefixOf(redis)}kv:`
  });
  kvs.set(redis, kv);

  return kv;
};

/** The realtime channels across every replica, under `<prefix>rt:`: refused while Redis is not connected. */
export const redisRealtimeOf = (redis: RedisConnection): PubSubAdapter =>
  redisPubSubOf(redis, 'rt:', 'A realtime channel');
