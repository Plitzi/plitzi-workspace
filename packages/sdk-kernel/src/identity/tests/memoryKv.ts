import type { SessionKv } from '../kvSessions';

/** A key-value store in memory, as `SessionKv` reads one — its lifetimes kept, so a test can see what lapses. */
export const memoryKv = (): SessionKv & { keys: () => string[] } => {
  const entries = new Map<string, { value: string; expiresAt?: number }>();
  const live = (key: string): string | undefined => {
    const entry = entries.get(key);
    if (entry?.expiresAt !== undefined && entry.expiresAt <= Date.now()) {
      entries.delete(key);

      return undefined;
    }

    return entry?.value;
  };
  const put = (key: string, value: string, ttlSeconds?: number): void => {
    entries.set(key, { value, ...(ttlSeconds === undefined ? {} : { expiresAt: Date.now() + ttlSeconds * 1000 }) });
  };

  return {
    get: key => Promise.resolve(live(key)),
    set: (key, value, ttlSeconds) => {
      put(key, value, ttlSeconds);

      return Promise.resolve();
    },
    delete: key => {
      entries.delete(key);

      return Promise.resolve();
    },
    increment: (key, amount, ttlSeconds) => {
      const next = Number(live(key) ?? 0) + amount;
      put(key, String(next), ttlSeconds);

      return Promise.resolve(next);
    },
    swap: (key, expected, next, ttlSeconds) => {
      if (live(key) !== expected) {
        return Promise.resolve(false);
      }

      put(key, next, ttlSeconds);

      return Promise.resolve(true);
    },
    keys: () => [...entries.keys()].filter(key => live(key) !== undefined)
  };
};
