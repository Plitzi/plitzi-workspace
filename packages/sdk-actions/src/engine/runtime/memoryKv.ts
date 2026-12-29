import type { ActionKvAdapter } from '../types';
import type { StoreMethods } from '@plitzi/sdk-kernel/http';

/** A value and, when it has one, the instant (epoch ms) it stops being one. */
export type KvEntry = { value: string; expiresAt?: number };

/** How many writes go by before the map is swept. Cheap enough to be unnoticeable, often enough to bound it. */
const SWEEP_EVERY = 256;

/** What a store is asked across processes: `back` is its own process's to say, so the others ask again instead. */
export type KvCommands = Omit<ActionKvAdapter, 'back'>;

/** Every method of the store, for the copy a server's workers share (`FleetStores`, `core/server/fleet/link.ts`). */
export const KV_METHODS: StoreMethods<KvCommands> = {
  get: true,
  set: true,
  delete: true,
  increment: true,
  swap: true
};

/**
 * The store's rules over a map somebody holds: what `createMemoryKv` is, and what a store that keeps the map
 * somewhere (`createFileKv`) is too — so the two answer identically and differ only in where the map lives.
 *
 * An adapter like any other: it stores strings and obeys no rules of its own. What a counter DOES lives in
 * `createKvStore`, so the in-process store and a deployment's own behave identically rather than nearly so.
 *
 * `changed` is told after every write that changed the map — an expired entry swept or read past included.
 */
export const createMapKv = (entries: Map<string, KvEntry>, changed: () => void = () => undefined): ActionKvAdapter => {
  let writes = 0;

  /**
   * Expiry only ever happened on READ, which is fine for a counter that is read as often as it is written and
   * unbounded for everything else: a rate-limit window keyed by caller, an idempotency key per delivery, anything
   * whose key is used once and never asked for again. Those entries expire and stay, and the map is the process's
   * memory. Redis sweeps its own; this is the same courtesy, amortised over the writes that cause the growth.
   */
  const sweep = () => {
    writes += 1;
    if (writes % SWEEP_EVERY !== 0) {
      return;
    }

    const now = Date.now();
    const before = entries.size;
    entries.forEach((entry, key) => {
      if (entry.expiresAt !== undefined && entry.expiresAt <= now) {
        entries.delete(key);
      }
    });
    if (entries.size !== before) {
      changed();
    }
  };

  const read = (key: string): KvEntry | undefined => {
    const entry = entries.get(key);
    if (!entry) {
      return undefined;
    }

    // Expiry is the store's own job everywhere else — Redis answers nothing for a key past its TTL — so this one
    // has to do it too, or the same code reads a stale counter here and an absent one in production.
    if (entry.expiresAt !== undefined && entry.expiresAt <= Date.now()) {
      entries.delete(key);
      changed();

      return undefined;
    }

    return entry;
  };

  const expiry = (ttlSeconds?: number) => (ttlSeconds === undefined ? undefined : Date.now() + ttlSeconds * 1000);

  const write = (key: string, entry: KvEntry) => {
    entries.set(key, entry);
    changed();
    sweep();
  };

  return {
    get: key => Promise.resolve(read(key)?.value),
    set: (key, value, ttlSeconds) => {
      write(key, { value, expiresAt: expiry(ttlSeconds) });

      return Promise.resolve();
    },
    delete: key => {
      if (entries.delete(key)) {
        changed();
      }

      return Promise.resolve();
    },
    increment: (key, amount, ttlSeconds) => {
      const current = read(key);
      const base = Number(current?.value ?? 0);
      const next = (Number.isFinite(base) ? base : 0) + amount;
      // A counter it creates takes its lifetime now; a live one keeps its own, or takes this one when it has none.
      write(key, { value: String(next), expiresAt: current?.expiresAt ?? expiry(ttlSeconds) });

      return Promise.resolve(next);
    },
    swap: (key, expected, next, ttlSeconds) => {
      if (read(key)?.value !== expected) {
        return Promise.resolve(false);
      }

      write(key, { value: next, expiresAt: expiry(ttlSeconds) });

      return Promise.resolve(true);
    }
  };
};

/**
 * The `kv` tasks' fallback store: in this process, and nowhere else — gone when it stops.
 *
 * Real enough for a single replica and for local work, and deliberately not pretending otherwise — a deployment
 * running several replicas passes an adapter over something shared, because a counter that only counts its own
 * replica is a rate limit that multiplies by the number of them. One that must survive a restart passes
 * `createFileKv` (one process) or `createSqliteKv` (`@plitzi/sdk-actions/sqlite`).
 */
export const createMemoryKv = (): ActionKvAdapter => createMapKv(new Map());
