import { describe, expect, it } from 'vitest';

import { createKvStore } from './kvStore';
import { namespaceKv, spaceKvPatterns } from './namespaceKv';

import type { ActionKvAdapter } from '../types';

/** A store over a map, so what a space wrote can be read back as the keys the adapter was handed. */
const memory = () => {
  const keys = new Map<string, string>();
  const adapter: ActionKvAdapter = {
    get: key => Promise.resolve(keys.get(key)),
    set: (key, value) => Promise.resolve(void keys.set(key, value)),
    delete: key => Promise.resolve(void keys.delete(key)),
    increment: (key, amount) => {
      const next = Number(keys.get(key) ?? 0) + amount;
      keys.set(key, String(next));

      return Promise.resolve(next);
    },
    swap: (key, expected, next) => {
      if (keys.get(key) !== expected) {
        return Promise.resolve(false);
      }

      keys.set(key, next);

      return Promise.resolve(true);
    }
  };

  return { keys, store: createKvStore(adapter) };
};

const matches = (pattern: string, key: string): boolean =>
  new RegExp(`^${pattern.replace(/[.+?^${}()|[\]\\]/gu, '\\$&').replace(/\*/gu, '.*')}$`, 'u').test(key);

/** Everything a space wrote, and nothing another space did, is what its patterns name. */
describe('spaceKvPatterns', () => {
  it('matches every key a space wrote — values and lists — and none of another space', async () => {
    const { keys, store } = memory();
    const blog = namespaceKv(store, 19, 'production');
    const other = namespaceKv(store, 190, 'production');
    await blog.set('post:fox', { title: 'Fox' });
    await blog.listPut('posts', { id: 'fox', score: 1, value: {} });
    await other.set('post:fox', { title: 'Not the blog' });

    const patterns = spaceKvPatterns(19);
    const covered = [...keys.keys()].filter(key => patterns.some(pattern => matches(pattern, key)));

    expect(covered.sort()).toEqual(['kv:action:19:post:fox', 'kv:list:action:19:posts']);
  });
});

/** One space serving many businesses (RFC 0035): a run for one tenant never reads what a run for another wrote. */
describe('a tenant’s store', () => {
  it('is its own inside its space, values and lists, and one the space’s patterns still let go of', async () => {
    const { keys, store } = memory();
    const a = namespaceKv(store, 7, 'production', 'a');
    const b = namespaceKv(store, 7, 'production', 'b');
    const space = namespaceKv(store, 7, 'production');

    await a.set('orders', '3');
    await b.set('orders', '9');
    await a.listPut('booked', { id: 'x', score: 1, value: {} });

    expect(await a.get('orders')).toBe('3');
    expect(await b.get('orders')).toBe('9');
    expect(await space.get('orders')).toBeUndefined();
    expect((await b.listRange('booked')).length).toBe(0);
    for (const key of keys.keys()) {
      expect(spaceKvPatterns(7).some(pattern => matches(pattern, key))).toBe(true);
    }
  });
});

/** A space in several environments: what a run in one keeps is never what a run in another reads. */
describe('an environment’s store', () => {
  it('is its own inside its space, production’s the space’s unqualified keys, and all let go of with the space', async () => {
    const { keys, store } = memory();
    const production = namespaceKv(store, 7, 'production');
    const staging = namespaceKv(store, 7, 'staging');
    const draft = namespaceKv(store, 7, 'main', 'acme');

    await production.set('orders', '3');
    await staging.set('orders', 'a test');
    await draft.listPut('booked', { id: 'x', score: 1, value: {} });

    expect(await production.get('orders')).toBe('3');
    expect(await staging.get('orders')).toBe('a test');
    expect(await namespaceKv(store, 7, 'development').get('orders')).toBeUndefined();
    expect([...keys.keys()].sort()).toEqual([
      'kv:action:7:e~staging:orders',
      'kv:action:7:orders',
      'kv:list:action:7:e~main:t~acme:booked'
    ]);
    for (const key of keys.keys()) {
      expect(spaceKvPatterns(7).some(pattern => matches(pattern, key))).toBe(true);
    }
  });
});
