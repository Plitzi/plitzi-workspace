import { gatherDataChanges, SPACE_DATA_TOPIC, spaceDataChangeOf } from '@plitzi/sdk-kernel/engine';
import { serverLog } from '@plitzi/sdk-kernel/log';

import type { CacheFilter, CacheManager, SharedPageStore } from '../../types';
import type { PageEngine, SpaceDataChange } from '@plitzi/sdk-kernel/engine';
import type { PubSubAdapter } from '@plitzi/sdk-shared';

const LABEL = 'SSR cache';

const filterOf = ({ spaceId, environment, tenant }: SpaceDataChange): CacheFilter => ({
  spaceId,
  environment,
  ...(tenant === undefined ? {} : { tenant })
});

/**
 * What a run wrote of a space's data, dropped from the pages and answers kept of it — that tenant's, for a tenant's run
 * — so what an action saved is on its page from the next visit, as it says, rather than when a TTL runs out.
 *
 * - A run of this server's own engine (`engine.dataChanged`): through `cache`, which reaches every replica and the store
 *   they share, as any invalidation of this server does.
 * - A run of a worker, which serves no pages, says it on the bus (`SPACE_DATA_TOPIC`): every page server drops its own
 *   pages, and the shared store's — each, since none of them is the one that wrote.
 */
export const followDataChanges = ({
  engine,
  local,
  cache,
  bus,
  store
}: {
  engine?: PageEngine;
  local: CacheManager | null;
  /** The cache this server's invalidations reach every process through — its fleet's relay, set once it listens. */
  cache: () => CacheManager | null;
  bus?: PubSubAdapter;
  store?: SharedPageStore;
}): { close: () => Promise<void> } => {
  engine?.dataChanged?.(gatherDataChanges(change => cache()?.invalidate(filterOf(change))));

  if (!bus || (!local && !store)) {
    return { close: () => Promise.resolve() };
  }

  const dropHeard = gatherDataChanges(change => {
    const filter = filterOf(change);
    local?.invalidate(filter);
    store?.invalidate(filter).catch((error: unknown) => {
      serverLog.warn(LABEL, 'A page whose data a worker changed could not be dropped from the shared store', error);
    });
  });
  const subscribed = bus
    .subscribe(SPACE_DATA_TOPIC, raw => {
      const change = spaceDataChangeOf(raw);
      if (change) {
        dropHeard(change);
      } else {
        serverLog.warn(LABEL, `A message on ${SPACE_DATA_TOPIC} was ignored: it says no space's data`);
      }
    })
    .catch((error: unknown) => {
      serverLog.warn(
        LABEL,
        `Not subscribed to ${SPACE_DATA_TOPIC}: what a worker's runs write is on the pages here once their TTL runs out`,
        error
      );

      return undefined;
    });

  return {
    close: async () => {
      await (
        await subscribed
      )?.();
    }
  };
};
