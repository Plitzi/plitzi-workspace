import type { SessionKv } from './kvSessions';

/**
 * Sessions' key-value store in this process's memory — what a deployment that names none keeps them in: a restart signs
 * everybody out, and each process of a fleet keeps its own. Lifetimes kept; `keys` says what is live.
 */
export const createMemorySessionKv = (): SessionKv & { keys: () => string[] } => {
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
