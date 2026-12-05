import { describe, expect, it, vi } from 'vitest';

import { realtimeModuleFor } from '.';

import type { OfflineDataRaw, PubSubAdapter } from '@plitzi/sdk-shared';

/** A space that declares one channel the server may speak on. */
const SPACE_WITH_SCORES = {
  document: () =>
    Promise.resolve({
      schema: { settings: { channels: { 'scores:{id}': { access: { mode: 'public' }, publish: 'server' } } } },
      style: {}
    } as unknown as OfflineDataRaw) // only the channels are read
};

describe('the channels of a process that serves no page', () => {
  it('publish through the pubsub all the same (`serve: false`) — what its page servers hear and pass on', async () => {
    const publish = vi.fn<PubSubAdapter['publish']>(() => Promise.resolve());
    const pubsub: PubSubAdapter = { publish, subscribe: () => Promise.resolve(() => Promise.resolve()) };
    const realtime = realtimeModuleFor({
      adapters: { space: SPACE_WITH_SCORES },
      realtime: { serve: false, pubsub }
    });

    await realtime?.publish({ spaceId: 1, environment: 'main' }, 'scores:1', 'score', { points: 4 });

    expect(publish).toHaveBeenCalledWith(expect.stringContaining('scores:1'), expect.stringContaining('"points":4'));
  });
});
