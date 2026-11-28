import { DEFAULT_KV_PREFIX, LIST_SEGMENT } from './kvStore';

import type { Environment } from '@plitzi/sdk-shared';
import type { ActionKvStore } from '@plitzi/sdk-shared/functions';

/**
 * Prefixes every key with the space that wrote it.
 *
 * A shared store with unprefixed keys is one space reading — or overwriting — another's counters, which is the
 * cross-tenant leak this whole design exists to avoid. Done at the runner rather than in each task so a
 * deployment's own tasks inherit it too.
 */
const spaceScope = (spaceId: number): string => `action:${spaceId}:`;

/** Every key `store` is asked for, under `prefix`: a space's own keys, or a plugin's inside the space's. */
export const prefixKv = (store: ActionKvStore, prefix: string): ActionKvStore => {
  const scoped = (key: string) => `${prefix}${key}`;

  return {
    get: key => store.get(scoped(key)),
    set: (key, value, ttlSeconds) => store.set(scoped(key), value, ttlSeconds),
    delete: key => store.delete(scoped(key)),
    increment: (key, amount, ttlSeconds) => store.increment(scoped(key), amount, ttlSeconds),
    swap: (key, expected, next, ttlSeconds) => store.swap(scoped(key), expected, next, ttlSeconds),
    listPut: (list, entry, options) => store.listPut(scoped(list), entry, options),
    listRange: (list, range) => store.listRange(scoped(list), range),
    listRemove: (list, id) => store.listRemove(scoped(list), id),
    listSwap: (list, id, expected, next) => store.listSwap(scoped(list), id, expected, next),
    listChange: (list, id, change) => store.listChange(scoped(list), id, change),
    change: (key, change, lifetime) => store.change(scoped(key), change, lifetime)
  };
};

/**
 * An environment's keys inside its space's: each keeps its own, so a run in staging never reads or writes what
 * production keeps. Production's are the space's own keys, unqualified — where every key lived before environments
 * kept theirs apart — and the others are under their name.
 */
const environmentScope = (environment: Environment): string =>
  environment === 'production' ? '' : `e~${environment}:`;

/**
 * A space's store as a run of one of its environments reads it — and, in a space that serves many businesses, a
 * tenant's inside it (RFC 0035): a run for a tenant reads and writes that tenant's keys and no other's, a task or a
 * function inheriting it without asking.
 */
export const namespaceKv = (
  store: ActionKvStore,
  spaceId: number,
  environment: Environment,
  tenantId?: string
): ActionKvStore =>
  prefixKv(
    store,
    `${spaceScope(spaceId)}${environmentScope(environment)}${tenantId === undefined ? '' : `t~${tenantId}:`}`
  );

/**
 * The space's own store, under no environment: what the platform counts for it — a webhook's deliveries — rather than
 * what its code keeps.
 */
export const spaceKv = (store: ActionKvStore, spaceId: number): ActionKvStore => prefixKv(store, spaceScope(spaceId));

/**
 * Every key a space's store holds, as patterns over the adapter's keys (`createKvStore`'s `prefix`, `kv:` unless it was
 * given another) — for whoever has to let all of them go at once: a space that is deleted, or reset to how it started.
 */
export const spaceKvPatterns = (spaceId: number, prefix = DEFAULT_KV_PREFIX): string[] => [
  `${prefix}${spaceScope(spaceId)}*`,
  `${prefix}${LIST_SEGMENT}${spaceScope(spaceId)}*`
];
