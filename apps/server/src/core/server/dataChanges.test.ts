import { describe, expect, it, vi } from 'vitest';

import { SPACE_DATA_TOPIC } from '@plitzi/sdk-kernel/engine';
import { createMemoryPubSub } from '@plitzi/sdk-kernel/pubsub';

import { followDataChanges } from './dataChanges';

import type { CacheManager, SharedPageStore } from '../../types';
import type { PageEngine, SpaceDataChange } from '@plitzi/sdk-kernel/engine';

const cacheOf = (): CacheManager & { invalidate: ReturnType<typeof vi.fn> } => ({
  invalidate: vi.fn(() => 1),
  clear: vi.fn(),
  size: 0
});

const engineOf = () => {
  const listeners: ((change: SpaceDataChange) => void)[] = [];
  const engine = { dataChanged: listener => listeners.push(listener) } as Pick<PageEngine, 'dataChanged'> as PageEngine; // Only what is followed.

  return { engine, wrote: (change: SpaceDataChange) => listeners.forEach(listener => listener(change)) };
};

describe('what a run writes of a space’s data', () => {
  it('drops that tenant’s pages through the cache every replica is told, once a turn', async () => {
    const cache = cacheOf();
    const { engine, wrote } = engineOf();
    followDataChanges({ engine, local: cache, cache: () => cache });

    wrote({ spaceId: 4, environment: 'production', tenant: 'lola' });
    wrote({ spaceId: 4, environment: 'production', tenant: 'lola' });
    await Promise.resolve();

    expect(cache.invalidate.mock.calls).toEqual([[{ spaceId: 4, environment: 'production', tenant: 'lola' }]]);
  });

  // A worker serves no pages: it says what its runs wrote on the bus, and each page server drops its own and the store's.
  it('drops what a worker said on the bus, here and in the shared store', async () => {
    const local = cacheOf();
    const store = { invalidate: vi.fn(() => Promise.resolve()) } as unknown as SharedPageStore & {
      invalidate: ReturnType<typeof vi.fn>;
    }; // Only what is dropped.
    const bus = createMemoryPubSub();
    const followed = followDataChanges({ local, cache: () => local, bus, store });
    await vi.waitFor(async () => {
      await bus.publish(SPACE_DATA_TOPIC, JSON.stringify({ spaceId: 9, environment: 'main' }));
      expect(local.invalidate).toHaveBeenCalledWith({ spaceId: 9, environment: 'main' });
    });

    expect(store.invalidate).toHaveBeenCalledWith({ spaceId: 9, environment: 'main' });

    await followed.close();
    local.invalidate.mockClear();
    await bus.publish(SPACE_DATA_TOPIC, JSON.stringify({ spaceId: 9, environment: 'main' }));
    await Promise.resolve();

    expect(local.invalidate).not.toHaveBeenCalled();
  });
});
