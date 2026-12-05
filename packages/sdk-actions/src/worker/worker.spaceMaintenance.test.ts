import { createHash } from 'node:crypto';

import { afterEach, describe, expect, it } from 'vitest';

import { unusedPort } from '@plitzi/sdk-kernel/http';

import { createWorker } from './worker';

import type { HttpServer } from '@plitzi/sdk-kernel/http';
import type { ActionEntry, OfflineDataRaw, SpaceMaintenance, SSRUser } from '@plitzi/sdk-shared';

/**
 * One space's environment under maintenance, on a worker — which serves its calls alone: nothing of it runs while it
 * lasts, whoever asks — a visitor, its own people, the link's holder — so no write lands while its data is being changed.
 */

const TOKEN = 'the-link-a-designer-was-sent';
const MAINTENANCE: SpaceMaintenance = {
  since: '2026-12-05T10:00:00.000Z',
  message: 'Moving the oven',
  bypass: createHash('sha256').update(TOKEN).digest('hex')
};

const PING: ActionEntry = {
  id: 'ping',
  document: {
    name: 'Ping',
    output: { said: { type: 'text' } },
    nodes: {
      start: {
        id: 'start',
        title: 'start',
        type: 'trigger',
        action: 'call',
        params: { access: 'public' },
        preview: {},
        elementId: null,
        beforeNode: '',
        afterNode: 'ret',
        flowId: 'worker',
        enabled: true
      },
      ret: {
        id: 'ret',
        title: 'ret',
        type: 'task',
        action: 'flow.output',
        params: { values: '{"said": "pong"}' },
        preview: {},
        elementId: null,
        beforeNode: '',
        afterNode: '',
        flowId: 'worker',
        enabled: true
      }
    }
  }
};

// The worker reads no page of the space: a document with none is all it is handed.
const offlineData = { schema: { pages: [], flat: {} }, style: {} } as unknown as OfflineDataRaw;
const OWNER: SSRUser = {
  id: 7,
  username: 'owner',
  email: 'owner@example.com',
  verified: true,
  permissions: [],
  roles: [],
  token: ''
};

let worker: HttpServer | undefined;

afterEach(async () => {
  await worker?.close();
  worker = undefined;
});

/** A worker of one space, under `maintenance` unless `false`; `signedIn` is who every request is. */
const start = async (signedIn?: SSRUser, maintenance: SpaceMaintenance | false = MAINTENANCE) => {
  const port = await unusedPort();
  worker = createWorker({
    httpVersion: 1,
    adapters: {
      space: {
        resolve: () =>
          Promise.resolve({ spaceId: 1, environment: 'main', revision: 0, ...(maintenance ? { maintenance } : {}) }),
        document: () => Promise.resolve(offlineData),
        action: (_spaceId, actionId) => Promise.resolve(actionId === PING.id ? PING : undefined),
        member: (spaceId, user) => Promise.resolve(spaceId === 1 && user.id === OWNER.id)
      }
    },
    ...(signedIn ? { identity: { getUser: () => Promise.resolve(signedIn) } } : {})
  });
  await worker.listen(port, '127.0.0.1');

  return `http://127.0.0.1:${String(port)}`;
};

const call = (base: string, query = '', headers: Record<string, string> = {}) =>
  fetch(`${base}/_action${query}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify({ actionId: PING.id, input: {} })
  });

describe('a worker, for a space under maintenance', () => {
  it('answers a visitor’s call 503 in words, told when to come back, and runs none of it', async () => {
    const base = await start();
    const refused = await call(base);

    expect(refused.status).toBe(503);
    expect(refused.headers.get('retry-after')).toBe('300');
    expect(await refused.json()).toEqual({ error: 'Moving the oven', reason: 'maintenance' });
    // Not a page either: a worker serves calls alone, so whatever is asked is answered in words.
    const page = await fetch(`${base}/menu`);
    expect([page.status, page.headers.get('content-type')]).toEqual([503, 'application/json; charset=utf-8']);
  });

  it('runs the call of nobody who could look at its pages: the link’s holder, its own people', async () => {
    const base = await start();
    const linked = await call(base, `?plitzi-maintenance=${TOKEN}`);
    expect(linked.status).toBe(503);
    expect(linked.headers.get('set-cookie')).toBeNull();
    expect((await call(base, '', { cookie: `plitzi-space-maintenance=${TOKEN}` })).status).toBe(503);
    await worker?.close();

    const owned = await start(OWNER);
    const refused = await call(owned);
    expect(refused.status).toBe(503);
    expect(await refused.json()).toMatchObject({ reason: 'maintenance' });
  });

  it('runs every call of a space out of maintenance', async () => {
    const base = await start(undefined, false);
    const run = await call(base);

    expect(run.status).toBe(200);
    expect(await run.json()).toMatchObject({ output: { said: 'pong' } });
  });
});
