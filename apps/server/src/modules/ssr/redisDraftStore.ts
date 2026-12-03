import { redisClientOf, redisPrefixOf } from '@plitzi/sdk-kernel/redis';
import { isRecord } from '@plitzi/sdk-shared/helpers';

import type { RedisConnection } from '@plitzi/sdk-kernel/redis';
import type { DraftEntry, DraftStore, OfflineDataRaw } from '@plitzi/sdk-shared';

type StoredDraft = { data: OfflineDataRaw; reusable: boolean; spaceId: number; inspected?: boolean };

const storedOf = (raw: string): StoredDraft | undefined => {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return undefined;
  }

  if (!isRecord(value) || typeof value.spaceId !== 'number' || !isRecord(value.data)) {
    return undefined;
  }

  return {
    // Written by `put` below, which stores what the server handed it: a document it already read as one.
    data: value.data as OfflineDataRaw,
    reusable: value.reusable === true,
    spaceId: value.spaceId,
    ...(value.inspected === true ? { inspected: true } : {})
  };
};

/**
 * The drafts a preview shows, in the deployment's Redis (`redis`), under `<prefix>draft:` — so a preview minted on one
 * replica opens on any other. The default, kept in one process's memory, resolves it only on the replica that minted
 * it, and a second replica exists exactly when the site is busy: the page then renders the SAVED space, which reads as
 * the preview reverting on its own.
 *
 * A draft is a whole document, kept under its own key with a TTL and never scanned: only whoever holds the token can
 * name it. One not kept — Redis not connected — refuses the preview rather than minting a link that shows nothing.
 */
export const createRedisDraftStore = (redis: RedisConnection): DraftStore => {
  const key = (token: string): string => `${redisPrefixOf(redis)}draft:${token}`;
  const client = () => redisClientOf(redis, 'A draft preview');

  return {
    put: async (token, data, { ttlMs, reusable = false, spaceId, inspected = false }) => {
      const stored: StoredDraft = { data, reusable, spaceId, ...(inspected ? { inspected } : {}) };
      // Seconds, rounded up: a TTL that floors to zero is a key Redis drops at once, which fails like an expiry.
      await client().set(key(token), JSON.stringify(stored), 'EX', Math.max(1, Math.ceil(ttlMs / 1000)));
    },
    take: async (token): Promise<DraftEntry | undefined> => {
      const raw = await client().get(key(token));
      if (!raw) {
        return undefined;
      }

      const stored = storedOf(raw);
      /**
       * One-shot means one, across every replica: a draft that is not reusable goes with the read that resolved it, and
       * so does one that cannot be read — answering every later request with the same corruption helps nobody. `del`
       * after the read rather than one `GETDEL`: the two differ only when one browser fetches the same one-shot URL
       * twice at once, and the second answering the draft too is the harmless direction.
       */
      if (!stored?.reusable) {
        await client().del(key(token));
      }

      return stored;
    },
    drop: async token => {
      await client().del(key(token));
    }
  };
};
