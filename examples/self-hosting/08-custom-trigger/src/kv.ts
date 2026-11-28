import type { ActionKvAdapter } from '@plitzi/sdk-actions';

/**
 * The store seam, written out in full — because it is the one that degrades in SILENCE.
 *
 * Without it the module keeps its own Map, which is honest for one process and a no-op for a cluster: two
 * replicas each think they are the only run in flight, so single-flight stops being single, a cancel never
 * reaches the replica running the flow, and a redelivery runs the work twice. Nothing errors. The symptom is a
 * customer charged twice on a Tuesday.
 *
 * Five operations over strings, and no rule to obey — everything that decides how a counter behaves lives above
 * this. Against Redis they are one command each — `increment` and `swap` a short script, since each writes two
 * things as one — which is the whole reason the seam is this shape:
 *
 * | here        | Redis                 |
 * |-------------|-----------------------|
 * | `get`       | `GET key`             |
 * | `set`       | `SET key value EX s`  |
 * | `delete`    | `DEL key`             |
 * | `increment` | `INCRBY` + `EXPIRE … NX` in one `EVAL` |
 * | `swap`      | `GET` + `SET` in one `EVAL` |
 *
 * This one is a Map with real expiry so the example runs with nothing installed. Yours is the client you already
 * have; what matters is that `increment` is ATOMIC — it is the test-and-set the single-flight key is taken with,
 * and a get-then-set version of it is a race that hands the same key to two replicas.
 */
const entries = new Map<string, { value: string; expiresAt?: number }>();

const live = (key: string): { value: string; expiresAt?: number } | undefined => {
  const entry = entries.get(key);
  if (!entry) {
    return undefined;
  }

  if (entry.expiresAt !== undefined && entry.expiresAt <= Date.now()) {
    entries.delete(key);

    return undefined;
  }

  return entry;
};

export const exampleKv: ActionKvAdapter = {
  get: key => Promise.resolve(live(key)?.value),
  set: (key, value, ttlSeconds) => {
    entries.set(key, { value, ...(ttlSeconds === undefined ? {} : { expiresAt: Date.now() + ttlSeconds * 1000 }) });

    return Promise.resolve();
  },
  delete: key => {
    entries.delete(key);

    return Promise.resolve();
  },
  increment: (key, amount, ttlSeconds) => {
    const held = live(key);
    const next = Number(held?.value ?? '0') + amount;
    // A live counter keeps its own lifetime — a rate-limit window that renewed itself on every hit would never close —
    // and one created here (or holding none) takes `ttlSeconds`, in this same step: never an expiry set after.
    const expiresAt = held?.expiresAt ?? (ttlSeconds === undefined ? undefined : Date.now() + ttlSeconds * 1000);
    entries.set(key, { value: String(next), ...(expiresAt === undefined ? {} : { expiresAt }) });

    return Promise.resolve(next);
  },
  // Atomic here for free — nothing else runs between the read and the write in one process. A shared store has to
  // make it so: Redis with a script, SQL with `UPDATE … WHERE v = ?` and `INSERT IGNORE`.
  swap: (key, expected, next, ttlSeconds) => {
    if (live(key)?.value !== expected) {
      return Promise.resolve(false);
    }

    entries.set(key, {
      value: next,
      ...(ttlSeconds === undefined ? {} : { expiresAt: Date.now() + ttlSeconds * 1000 })
    });

    return Promise.resolve(true);
  }
};
