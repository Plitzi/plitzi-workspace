import { readHtmlCacheKey, readRscCacheKey } from './keys';

import type { CacheKeyFacts } from './keys';
import type { ServerCaches } from './serverCaches';
import type { CacheFilter, CacheManager } from '../../types';
import type { TtlCache } from '@plitzi/sdk-kernel/cache';

/** What the manager does to a cache, whatever it holds. */
type ManagedCache = Pick<TtlCache<never>, 'invalidateWhere' | 'clear' | 'size'>;

type ReadableCache = { store: ManagedCache; read: (key: string) => CacheKeyFacts };

/**
 * Whether an entry is one the filter names. An entry that is not any one host's (the space as read for a render) is
 * named by a filter on a host too: the page that host serves is rendered from it, and dropping the page while keeping
 * it would render the same page again. A filter on a tenant names only that tenant's pages and answers: the space is
 * every tenant's, and a business's data changing changes none of it.
 */
const matches = (facts: CacheKeyFacts, filter: CacheFilter): boolean =>
  (filter.spaceId === undefined || facts.spaceId === String(filter.spaceId)) &&
  (filter.environment === undefined || facts.environment === filter.environment) &&
  (filter.hostname === undefined || facts.hostname === undefined || facts.hostname === filter.hostname) &&
  (filter.tenant === undefined || facts.tenant === filter.tenant);

const clearCounted = (store: ManagedCache): number => {
  const count = store.size;
  store.clear();

  return count;
};

/**
 * `server.cache` over every cache a render is kept in: the pages, the RSC answers, and the space as read for both —
 * and the copies of the hosts' unavailable pages, drawn of the same space.
 *
 * All of them, because they hold one change between them. Dropping the pages alone left the space they were rendered
 * from, and the next request rendered the page that had just been dropped from it — an invalidation that cleared
 * every page and changed none of them; and a copy left of an unavailable page removed stood in for its space after it.
 */
export const buildCacheManager = ({ html, rsc, unavailable }: ServerCaches): CacheManager => {
  const caches: ReadableCache[] = [
    ...(html ? [{ store: html, read: readHtmlCacheKey }] : []),
    ...(rsc ? [{ store: rsc, read: readRscCacheKey }] : [])
  ];

  return {
    invalidate(filter?: CacheFilter): number {
      if (!filter || Object.keys(filter).length === 0) {
        return caches.reduce((count, { store }) => count + clearCounted(store), unavailable.drop());
      }

      return caches.reduce(
        (count, { store, read }) => count + store.invalidateWhere(key => matches(read(key), filter)),
        unavailable.drop(filter)
      );
    },
    clear() {
      caches.forEach(({ store }) => store.clear());
      unavailable.drop();
    },
    get size() {
      return caches.reduce((count, { store }) => count + store.size, 0);
    }
  };
};
