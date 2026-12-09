import { isRecord } from '../data/isRecord';
import { redisPubSubOf } from '../redis';

import type { SpaceDataChange } from './page';
import type { RedisConnection } from '../redis';
import type { PubSubAdapter } from '@plitzi/sdk-shared';

/**
 * Where a process that runs a space's actions and serves none of its pages — a worker — says that a run wrote the space's
 * data: on the bus the page servers drop their pages through (`pageCacheBusOf`), each dropping what it keeps of that
 * space — that tenant's — and of the pages every replica shares.
 */
export const SPACE_DATA_TOPIC = 'space.data';

/**
 * The bus the page servers of a deployment drop their pages through, in its Redis: `<prefix>cache:`. One for every
 * process that says something there — a page server, a worker, an API that writes the spaces.
 */
export const pageCacheBusOf = (redis: RedisConnection): PubSubAdapter =>
  redisPubSubOf(redis, 'cache:', 'The page cache bus');

/** A change as it travelled on the bus, or nothing when it is not one. */
export const spaceDataChangeOf = (raw: string): SpaceDataChange | undefined => {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return undefined;
  }

  if (!isRecord(value) || typeof value.spaceId !== 'number' || typeof value.environment !== 'string') {
    return undefined;
  }

  return {
    spaceId: value.spaceId,
    environment: value.environment,
    ...(typeof value.tenant === 'string' && value.tenant !== '' ? { tenant: value.tenant } : {})
  };
};

/**
 * `flush`, told each change once however many writes made it: a run that writes ten keys of one tenant is one change.
 * Gathered for the rest of the current turn — before whatever the run answers leaves — so the next visit is drawn
 * from what it wrote.
 */
export const gatherDataChanges = (flush: (change: SpaceDataChange) => void): ((change: SpaceDataChange) => void) => {
  const pending = new Map<string, SpaceDataChange>();

  return change => {
    const key = `${String(change.spaceId)}\0${change.environment}\0${change.tenant ?? ''}`;
    if (pending.size === 0) {
      queueMicrotask(() => {
        const changes = [...pending.values()];
        pending.clear();
        changes.forEach(each => {
          flush(each);
        });
      });
    }

    pending.set(key, change);
  };
};
