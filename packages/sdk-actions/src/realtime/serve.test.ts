import { describe, expect, it, vi } from 'vitest';

import { createActionRealtime, realtimeModuleFor } from '.';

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
  it('publish through the pubsub all the same (a worker: `asWorker`) — what its page servers hear and pass on', async () => {
    const publish = vi.fn<PubSubAdapter['publish']>(() => Promise.resolve());
    const pubsub: PubSubAdapter = { publish, subscribe: () => Promise.resolve(() => Promise.resolve()) };
    const realtime = realtimeModuleFor({
      adapters: { space: SPACE_WITH_SCORES },
      realtime: { pubsub },
      asWorker: true
    });

    await realtime?.publish({ spaceId: 1, environment: 'main' }, 'scores:1', 'score', { points: 4 });

    expect(publish).toHaveBeenCalledWith(expect.stringContaining('scores:1'), expect.stringContaining('"points":4'));
  });

  it('listen to nothing: a publisher holds no connection, so it relays nothing between replicas', async () => {
    const subscribe = vi.fn<PubSubAdapter['subscribe']>(() => Promise.resolve(() => Promise.resolve()));
    const pubsubOf = (): PubSubAdapter => ({ publish: () => Promise.resolve(), subscribe });
    const publishing = realtimeModuleFor({
      adapters: { space: SPACE_WITH_SCORES },
      realtime: { pubsub: pubsubOf() },
      asWorker: true
    });
    await publishing?.publish({ spaceId: 1, environment: 'main' }, 'scores:1', 'score', { points: 1 });

    expect(subscribe).not.toHaveBeenCalled();
    // A page server listens for the publishes another replica relays it — the stream it holds may be asked of either.
    realtimeModuleFor({ adapters: { space: SPACE_WITH_SCORES }, realtime: { pubsub: pubsubOf() } });
    expect(subscribe).toHaveBeenCalled();
  });

  // An API answering test runs, a queue consumer: neither serves a page, and each listened to every replica's relayed
  // publishes, to drop them.
  it('are an actions runner’s too (`createActionRealtime`): it publishes, and listens to nothing', async () => {
    const publish = vi.fn<PubSubAdapter['publish']>(() => Promise.resolve());
    const subscribe = vi.fn<PubSubAdapter['subscribe']>(() => Promise.resolve(() => Promise.resolve()));
    const realtime = createActionRealtime({ document: SPACE_WITH_SCORES.document, pubsub: { publish, subscribe } });

    await realtime.publish({ spaceId: 1, environment: 'main' }, 'scores:1', 'score', { points: 2 });

    expect(publish).toHaveBeenCalledWith(expect.stringContaining('scores:1'), expect.stringContaining('"points":2'));
    expect(subscribe).not.toHaveBeenCalled();
  });
});
