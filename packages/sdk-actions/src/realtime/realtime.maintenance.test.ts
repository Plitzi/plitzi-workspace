import { describe, expect, it } from 'vitest';

import { createMemoryPubSub } from '@plitzi/sdk-kernel/pubsub';

import { handleRealtimePublish } from './handlers';
import { createRealtimeHub } from './hub';
import { createRealtimeRetained } from './retained';
import { buildRes, connect, request } from './tests/realtimeFixtures';
import { createMemoryKv } from '../engine/runtime/memoryKv';

describe('realtime, while the space is under maintenance', () => {
  // A page open since before its space went under maintenance: what it says reaches nobody, and is refused in words
  // the page reads as the maintenance — a space of its own that is open goes on as before.
  it('refuses what a page publishes while its space is under maintenance', async () => {
    const held = { message: 'Moving the oven', retryAfterSeconds: 300 };
    const hub = createRealtimeHub(
      createMemoryPubSub(),
      createRealtimeRetained(createMemoryKv()),
      undefined,
      undefined,
      space => Promise.resolve(space.spaceId === 1 ? held : undefined)
    );
    const alice = await connect(hub, 'board:1');
    const bob = await connect(hub, 'board:1');
    const { res, sent } = buildRes();

    await handleRealtimePublish({
      req: request({}, undefined, { token: alice.ready?.token, topic: 'board:1', type: 'cursor', data: { x: 1 } }),
      res,
      hub
    });

    expect(sent.status).toBe(503);
    expect(JSON.parse(sent.body)).toMatchObject({ error: 'Moving the oven', reason: 'maintenance' });
    expect(bob.heard().some(entry => entry.type === 'cursor')).toBe(false);
    await Promise.all([alice.close(), bob.close()]);
  });
});
