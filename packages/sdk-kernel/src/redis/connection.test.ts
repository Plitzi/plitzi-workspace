import { describe, expect, it, vi } from 'vitest';

import { redisClientOf, redisPrefixOf, redisPubSubOf, redisSubscriberOf } from './connection';

import type { RedisClient, RedisConnection, RedisSubscriber } from './connection';

/** A Redis in miniature: one bus, every listening connection made of the client, and how many were made. */
const fakeClient = () => {
  const listening: { channels: Set<string>; listeners: ((channel: string, message: string) => void)[] }[] = [];
  const duplicate = vi.fn((): RedisSubscriber => {
    const connection: (typeof listening)[number] = { channels: new Set(), listeners: [] };
    listening.push(connection);

    return {
      subscribe: channel => {
        connection.channels.add(channel);

        return Promise.resolve();
      },
      unsubscribe: channel => {
        connection.channels.delete(channel);

        return Promise.resolve();
      },
      on: (event: string, listener: (channel: string, message: string) => void) => {
        if (event === 'message') {
          connection.listeners.push(listener);
        }
      }
    };
  });
  const client: RedisClient = {
    get: () => Promise.resolve(null),
    getBuffer: () => Promise.resolve(null),
    set: () => Promise.resolve('OK'),
    del: () => Promise.resolve(0),
    eval: () => Promise.resolve(null),
    publish: (channel, message) => {
      listening
        .filter(entry => entry.channels.has(channel))
        .forEach(entry => entry.listeners.forEach(listener => listener(channel, message)));

      return Promise.resolve(1);
    },
    duplicate
  };

  return { client, duplicate, listening };
};

describe('the Redis a deployment shares', () => {
  it('starts its keys with plitzi: unless told otherwise', () => {
    expect(redisPrefixOf({ client: () => undefined })).toBe('plitzi:');
    expect(redisPrefixOf({ client: () => undefined, prefix: 'plitzi:dev:' })).toBe('plitzi:dev:');
  });

  it('refuses what needs it while it is not connected, naming what', () => {
    expect(() => redisClientOf({ client: () => undefined }, 'Key/value storage')).toThrow(
      'Key/value storage needs Redis, which is not connected'
    );
  });

  it('listens on one connection per client, whoever listens', () => {
    const { client, duplicate } = fakeClient();

    expect(redisSubscriberOf(client)).toBe(redisSubscriberOf(client));
    expect(duplicate).toHaveBeenCalledTimes(1);
  });
});

describe('redisPubSubOf', () => {
  it('delivers under its own channels, apart from another name on the same connection', async () => {
    const { client, duplicate } = fakeClient();
    const redis: RedisConnection = { client: () => client, prefix: 'plitzi:dev:' };
    const realtime = redisPubSubOf(redis, 'rt:', 'Realtime');
    const cache = redisPubSubOf(redis, 'cache:', 'The page cache');
    const heard: string[] = [];
    await realtime.subscribe('board', message => heard.push(`rt:${message}`));
    await cache.subscribe('board', message => heard.push(`cache:${message}`));

    await realtime.publish('board', 'moved');

    expect(heard).toEqual(['rt:moved']);
    expect(duplicate).toHaveBeenCalledTimes(1);
  });

  it('publishes on the client alone: a process that only publishes opens no listening connection', async () => {
    const { client, duplicate } = fakeClient();
    const published: string[] = [];
    const publishing: RedisClient = {
      ...client,
      publish: async (channel, message) => {
        published.push(`${channel} ${message}`);

        return client.publish(channel, message);
      }
    };
    const pubsub = redisPubSubOf({ client: () => publishing, prefix: 'plitzi:dev:' }, 'rt:', 'Realtime');

    await pubsub.publish('board', 'moved');
    await pubsub.publish('board', 'again');

    expect(published).toEqual(['plitzi:dev:rt:board moved', 'plitzi:dev:rt:board again']);
    expect(duplicate).not.toHaveBeenCalled();
  });

  it('rejects while Redis is not connected — never a message only this process hears — and works once it is', async () => {
    const { client } = fakeClient();
    const connection: { client?: RedisClient } = {};
    const pubsub = redisPubSubOf({ client: () => connection.client }, 'rt:', 'Realtime channels');

    await expect(pubsub.publish('board', 'lost')).rejects.toThrow('Realtime channels needs Redis');
    await expect(pubsub.subscribe('board', () => undefined)).rejects.toThrow('Realtime channels needs Redis');

    connection.client = client;
    const heard: string[] = [];
    await pubsub.subscribe('board', message => heard.push(message));
    await pubsub.publish('board', 'kept');

    expect(heard).toEqual(['kept']);
  });
});
