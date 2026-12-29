import { createRedisPubSub } from '../pubsub/redisPubSub';

import type { PubSubAdapter } from '@plitzi/sdk-shared';

/**
 * The second connection pub/sub listens on, by shape — what `duplicate()` of an `ioredis` client answers. One in
 * subscriber mode does nothing else, and it says when it drops and when it is back (`close`, `reconnecting`, `ready`):
 * what a listener that must hear every message reads to know it may have missed one.
 */
export type RedisSubscriber = {
  subscribe: (channel: string) => Promise<unknown>;
  unsubscribe: (channel: string) => Promise<unknown>;
  on: {
    (event: 'message', listener: (channel: string, message: string) => void): unknown;
    (event: 'close' | 'reconnecting' | 'ready', listener: () => void): unknown;
    (event: 'error', listener: (error: Error) => void): unknown;
  };
};

/**
 * A Redis client by shape: the commands the server's shared stores send. `ioredis` fits as it is, and so does anything
 * answering the same calls.
 */
export type RedisClient = {
  get: (key: string) => Promise<string | null>;
  getBuffer: (key: string) => Promise<Buffer | null>;
  set: {
    (key: string, value: string): Promise<unknown>;
    (key: string, value: string, mode: 'EX', seconds: number): Promise<unknown>;
  };
  del: (key: string) => Promise<number>;
  eval: (script: string, numKeys: number, ...args: (string | number | Buffer)[]) => Promise<unknown>;
  publish: (channel: string, message: string) => Promise<unknown>;
  /** A connection of its own, for listening (see {@link RedisSubscriber}). */
  duplicate: () => RedisSubscriber;
};

/**
 * The Redis a deployment of several processes shares (`redis` of a server's configuration): what every store a single
 * process keeps in memory is kept in instead — the actions' `kv`, realtime channels, rendered pages, drafts, the sign-in
 * rate limit and the sessions' revocations — so each replica sees what the others did.
 */
export type RedisConnection = {
  /**
   * The client, asked on every use: undefined while it is not connected. A server is built before its Redis has
   * answered, and each store says what it does meanwhile — a run's `kv` fails, a page's channel refuses, a draft is
   * not kept, the sign-in rate limit counts in memory — never that the value is simply missing.
   */
  client: () => RedisClient | undefined;
  /**
   * Settles once the client is there again (at once when it is): what waits for it — a run's `kv` — goes on then.
   * Without it, `client` is asked again a few times, further apart each time.
   */
  back?: () => Promise<void>;
  /**
   * Put in front of every key and channel the server writes — `plitzi:dev:` — so several environments share one Redis
   * apart. Default `plitzi:`.
   */
  prefix?: string;
};

/** The prefix a connection's keys and channels start with. */
export const redisPrefixOf = (redis: RedisConnection): string => redis.prefix ?? 'plitzi:';

/** The connected client, or a refusal naming what could not be done without it. */
export const redisClientOf = (redis: RedisConnection, what: string): RedisClient => {
  const client = redis.client();
  if (!client) {
    // The code a driver gives a store out of reach: `failureOf` answers it as passing, a 503, never as a defect.
    throw Object.assign(new Error(`${what} needs Redis, which is not connected`), { code: 'ECONNREFUSED' });
  }

  return client;
};

/** One listening connection per client, whoever listens on it: each subscriber is a connection to the Redis. */
const subscribers = new WeakMap<RedisClient, RedisSubscriber>();

/** The client's listening connection, made the first time it is asked for. */
export const redisSubscriberOf = (client: RedisClient): RedisSubscriber => {
  const existing = subscribers.get(client);
  if (existing) {
    return existing;
  }

  const subscriber = client.duplicate();
  // Listened to, so a Redis that goes is no "Unhandled error event" printed by `ioredis` on every attempt to reconnect
  // — nor, on an emitter that throws an error nobody listens to, the end of the process. The outage is the client's
  // own connection's to say, once; what listens here reads `close`, `reconnecting` and `ready`.
  subscriber.on('error', () => undefined);
  subscribers.set(client, subscriber);

  return subscriber;
};

const pubsubs = new WeakMap<RedisClient, Map<string, PubSubAdapter>>();

const pubsubOf = (client: RedisClient, prefix: string): PubSubAdapter => {
  const byPrefix = pubsubs.get(client) ?? new Map<string, PubSubAdapter>();
  pubsubs.set(client, byPrefix);
  const existing = byPrefix.get(prefix);
  if (existing) {
    return existing;
  }

  const created = createRedisPubSub({ publisher: client, subscriber: redisSubscriberOf(client), prefix });
  byPrefix.set(prefix, created);

  return created;
};

/**
 * Pub/sub over the connection, on channels under `<prefix><name>` — `plitzi:rt:` for realtime. Asks for the client on
 * every call: one not connected is a rejected promise naming `what`, never a message delivered to this process alone.
 * Every adapter of a client listens on one connection.
 */
export const redisPubSubOf = (redis: RedisConnection, name: string, what: string): PubSubAdapter => {
  const prefix = `${redisPrefixOf(redis)}${name}`;

  return {
    // On the client itself: a process that only publishes — a worker — opens no listening connection it never uses.
    publish: async (topic, message) => {
      await redisClientOf(redis, what).publish(`${prefix}${topic}`, message);
    },
    subscribe: async (topic, listener) => pubsubOf(redisClientOf(redis, what), prefix).subscribe(topic, listener)
  };
};
