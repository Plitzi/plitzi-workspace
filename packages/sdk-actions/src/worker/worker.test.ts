import { mkdtempSync, rmSync } from 'node:fs';
import { request as httpRequest } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { unusedPort } from '@plitzi/sdk-kernel/http';
import { beginMaintenance, endMaintenance, fileMaintenance } from '@plitzi/sdk-kernel/maintenance';

import { engineOnWorker } from './elsewhere';
import { createWorker } from './worker';
import { createRemoteRenderResolver } from '../render/remote';

import type { WorkerConfig } from './worker';
import type { ActionTenantStore } from '../engine/types';
import type { HttpServer } from '@plitzi/sdk-kernel/http';
import type { SSRRequest } from '@plitzi/sdk-kernel/types';
import type { ActionEntry, Element, ElementInteraction, OfflineDataRaw, SSRUser } from '@plitzi/sdk-shared';

const node = (id: string, overrides: Partial<ElementInteraction>): ElementInteraction => ({
  id,
  title: id,
  type: 'task',
  action: '',
  params: {},
  preview: {},
  elementId: null,
  beforeNode: '',
  afterNode: '',
  flowId: 'worker',
  enabled: true,
  ...overrides
});

/** A public call that counts in the space's kv and answers who asked: what a page's browser calls. */
const COUNT: ActionEntry = {
  id: 'count',
  document: {
    name: 'Count',
    output: { count: { type: 'number' }, who: { type: 'text' } },
    nodes: {
      start: node('start', { type: 'trigger', action: 'call', params: { access: 'public' }, afterNode: 'count' }),
      count: node('count', { action: 'kv.increment', params: { key: 'calls', amount: '1' }, afterNode: 'ret' }),
      ret: node('ret', {
        action: 'flow.output',
        params: { values: '{"count": {{ count.value }}, "who": "{{ user.username }}"}' }
      })
    }
  }
};

const offlineData = { schema: { pages: [], flat: {} }, style: {} } as unknown as OfflineDataRaw;
const ADA = { id: 7, username: 'ada', permissions: [], roles: [], email: 'ada@example.com', verified: true, token: '' };

let worker: HttpServer | undefined;

afterEach(async () => {
  await worker?.close();
  worker = undefined;
});

/** A worker of one space, on a port of its own; answers where to reach it. */
const start = async (signedIn?: SSRUser): Promise<string> => {
  const port = await unusedPort();
  worker = createWorker({
    httpVersion: 1,
    adapters: {
      space: {
        resolve: () => Promise.resolve({ spaceId: 1, environment: 'main', revision: 0 }),
        document: () => Promise.resolve(offlineData),
        action: (_spaceId, actionId) => Promise.resolve(actionId === COUNT.id ? COUNT : undefined)
      }
    },
    ...(signedIn ? { identity: { getUser: () => Promise.resolve(signedIn) } } : {})
  });
  await worker.listen(port, '127.0.0.1');

  return `http://127.0.0.1:${String(port)}`;
};

const call = (base: string) =>
  fetch(`${base}/_action`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ actionId: COUNT.id, input: {} })
  });

describe('a worker', () => {
  it('runs a space’s call, its kv kept between calls', async () => {
    const base = await start();

    const first = (await (await call(base)).json()) as { output: { count: number } };
    const second = (await (await call(base)).json()) as { output: { count: number } };

    expect(first.output.count).toBe(1);
    expect(second.output.count).toBe(2);
  });

  it('knows who is calling from the identity it is given', async () => {
    const base = await start(ADA);

    const answer = (await (await call(base)).json()) as { output: { who: string } };

    expect(answer.output.who).toBe('ada');
  });

  // The page servers read a session's roles as it began: a tenant created here is its owner's in them only if told.
  it('tells the identity it is given of the account a task made a tenant’s owner', async () => {
    const told: number[] = [];
    const CREATE: ActionEntry = {
      id: 'create',
      document: {
        name: 'Create',
        output: { slug: { type: 'text' } },
        nodes: {
          start: node('start', { type: 'trigger', action: 'call', params: { access: 'session' }, afterNode: 'made' }),
          made: node('made', { action: 'tenant.create', params: { slug: 'ana', name: 'Ana' }, afterNode: 'ret' }),
          ret: node('ret', { action: 'flow.output', params: { values: '{"slug": "{{ made.tenant.slug }}"}' } })
        }
      }
    };
    const tenantsDocument = {
      schema: {
        pages: [],
        flat: {},
        settings: { tenants: { brand: {}, roles: { owner: ['tenantManage'] }, signup: 'review' } }
      },
      style: {}
    } as unknown as OfflineDataRaw; // A space that serves tenants, and nothing else.
    const port = await unusedPort();
    worker = createWorker({
      httpVersion: 1,
      adapters: {
        space: {
          resolve: () => Promise.resolve({ spaceId: 1, environment: 'main', revision: 0 }),
          document: () => Promise.resolve(tenantsDocument),
          action: (_spaceId, actionId) => Promise.resolve(actionId === CREATE.id ? CREATE : undefined)
        },
        tenants: {
          // Only `create` is reached.
          store: {
            create: (_scope: unknown, tenant: { slug: string; name: string; status: 'pending' }) =>
              Promise.resolve({
                id: 't1',
                ...tenant,
                brand: {},
                plan: null,
                secrets: [],
                domains: [],
                embedSites: [],
                billing: null,
                suspension: null
              })
          } as unknown as ActionTenantStore
        }
      },
      identity: {
        getUser: () => Promise.resolve(ADA),
        accountChanged: accountId => {
          told.push(accountId);

          return Promise.resolve();
        }
      }
    });
    await worker.listen(port, '127.0.0.1');
    const answer = await fetch(`http://127.0.0.1:${String(port)}/_action`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ actionId: CREATE.id, input: {} })
    });

    expect(await answer.json()).toMatchObject({ output: { slug: 'ana' } });
    expect(told).toEqual([ADA.id]);
  });

  it('answers 404 for a page: it serves none', async () => {
    const base = await start();

    expect((await fetch(`${base}/about`)).status).toBe(404);
  });

  it('serves no page its channels — the page servers do — and still runs what publishes on them', async () => {
    const base = await start();

    expect((await fetch(`${base}/_realtime`)).status).toBe(404);
    expect((await call(base)).status).toBe(200);
  });

  it('keeps no call a page could not run — that is its page server’s — though it runs the jobs', async () => {
    const port = await unusedPort();
    worker = createWorker({
      httpVersion: 1,
      action: { jobs: {} },
      adapters: {
        space: {
          resolve: () => Promise.resolve({ spaceId: 1, environment: 'main', revision: 0 }),
          document: () => Promise.resolve(offlineData),
          action: (_spaceId, actionId) => Promise.resolve(actionId === COUNT.id ? COUNT : undefined),
          // Listed, so the engine runs jobs: what a page server keeps a call for.
          actions: () => Promise.resolve([COUNT])
        }
      }
    });
    await worker.listen(port, '127.0.0.1');
    const base = `http://127.0.0.1:${String(port)}`;
    const kept = await fetch(`${base}/_plitzi/queued`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ actionId: COUNT.id, input: {}, key: 'one' })
    });

    // The worker's own 404, with nothing said: no stage of it answers there.
    expect(kept.status).toBe(404);
    expect(await kept.text()).toBe('');
    expect((await call(base)).status).toBe(200);
  });

  // A release that changes the databases: the worker answers its calls 503, in words a page shows, while it lasts —
  // the operator's token passing to try the release — and serves again once it is over.
  it('answers its calls 503 under maintenance, the operator’s too, and serves again once it ends', async () => {
    const folder = mkdtempSync(path.join(tmpdir(), 'plitzi-worker-maintenance-'));
    const file = path.join(folder, 'maintenance.json');
    const store = fileMaintenance(file);
    try {
      const port = await unusedPort();
      worker = createWorker({
        httpVersion: 1,
        maintenance: { file, everyMs: 20 },
        adapters: {
          space: {
            resolve: () => Promise.resolve({ spaceId: 1, environment: 'main', revision: 0 }),
            document: () => Promise.resolve(offlineData),
            action: (_spaceId, actionId) => Promise.resolve(actionId === COUNT.id ? COUNT : undefined)
          }
        }
      });
      await worker.listen(port, '127.0.0.1');
      const base = `http://127.0.0.1:${String(port)}`;
      const settle = () => new Promise(resolve => setTimeout(resolve, 80));

      const { token } = await beginMaintenance(store, { message: 'Moving to a bigger database' });
      await settle();
      const refused = await call(base);
      const operator = await fetch(`${base}/_action`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-plitzi-maintenance': token },
        body: JSON.stringify({ actionId: COUNT.id, input: {} })
      });

      expect(refused.status).toBe(503);
      expect(refused.headers.get('retry-after')).toBe('300');
      expect(await refused.json()).toEqual({ error: 'Moving to a bigger database', reason: 'maintenance' });
      // The operator passes the gate to look, but nothing of a space runs under the deployment's maintenance: a pause
      // of every space, refused by the engine whoever asks.
      expect(operator.status).toBe(503);
      expect(await operator.json()).toMatchObject({ reason: 'maintenance', error: 'Moving to a bigger database' });
      // Still in rotation: the replicas answer the maintenance, a balancer must not take them all out.
      const health = await fetch(`${base}/health`);
      expect(health.status).toBe(200);
      expect(await health.json()).toMatchObject({ maintenance: { on: true } });

      await endMaintenance(store);
      await settle();

      expect((await call(base)).status).toBe(200);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it('is given no realtime: said where it is, never taken quietly', () => {
    expect(() =>
      createWorker({
        httpVersion: 1,
        adapters: {
          space: { resolve: () => Promise.resolve({ spaceId: 1 }), document: () => Promise.resolve(offlineData) }
        },
        // A deployment written for the worker that served channels, in JavaScript: what the type now refuses.
        ...({ realtime: { transport: 'websocket' } } as unknown as Partial<WorkerConfig>)
      })
    ).toThrow("createWorker does not take realtime: realtime is the page servers'");
  });

  it('refuses to start with nothing of the engine to run', () => {
    expect(() =>
      createWorker({
        httpVersion: 1,
        adapters: {
          space: { resolve: () => Promise.resolve({ spaceId: 1 }), document: () => Promise.resolve(offlineData) }
        }
      })
    ).toThrow('createWorker runs the actions engine, and was given none of it');
  });
});

describe('a page server’s server elements, resolved on a worker', () => {
  const SECRET = 'a-render-secret-of-thirty-two-chars!';
  /** Which version each action was read at. */
  const readAt: unknown[] = [];
  /** A render action: what a page's server provider reads, here who is looking and what the address said. */
  const READ: ActionEntry = {
    id: 'read',
    document: {
      name: 'Read',
      output: { who: { type: 'text' }, slug: { type: 'text' } },
      nodes: {
        start: node('start', {
          type: 'trigger',
          action: 'render',
          params: { access: 'public', input: '{"slug": {"type": "text"}}' },
          afterNode: 'ret'
        }),
        ret: node('ret', {
          action: 'flow.output',
          params: { values: '{"who": "{{ user.username }}", "slug": "{{ input.slug }}"}' }
        })
      }
    }
  };
  // The few fields a server provider's resolver reads: the rest of an element is the builder's.
  const FEED = {
    id: 'feed',
    definition: { type: 'apiContainer', items: [] },
    attributes: { action: 'read' }
  } as unknown as Element;
  const request = (): SSRRequest => ({
    method: 'GET',
    path: '/blog/hello',
    search: '',
    url: '/blog/hello',
    hostname: 'pages.example.com',
    protocol: 'http',
    headers: {},
    query: {},
    ctx: { spaceDeployment: { spaceId: 1, environment: 'main', revision: 0 } }
  });
  const resolveWith = (url: string, secret: string, req: SSRRequest) =>
    createRemoteRenderResolver({ url, secret })({
      element: FEED,
      flat: { feed: FEED },
      routeParams: { slug: 'hello' },
      queryParams: {},
      templateData: { variables: {}, routeParams: {}, queryParams: {}, origin: '', paintedKeys: new Set(), state: {} },
      req,
      spaceId: 1,
      environment: 'main',
      user: ADA,
      signal: new AbortController().signal
    });

  const startRendering = async (): Promise<string> => {
    const port = await unusedPort();
    worker = createWorker({
      httpVersion: 1,
      render: { secret: SECRET },
      adapters: {
        space: {
          resolve: () => Promise.reject(new Error('a render ask says its space: the host is never read')),
          document: () => Promise.resolve(offlineData),
          action: (_spaceId, actionId, at) => {
            readAt.push(at);

            return Promise.resolve(actionId === READ.id ? READ : undefined);
          }
        }
      }
    });
    await worker.listen(port, '127.0.0.1');

    return `http://127.0.0.1:${String(port)}`;
  };

  it('answers the element’s data for the visitor the page server signed in, and the run that fed it', async () => {
    const base = await startRendering();
    const req = request();

    expect(await resolveWith(base, SECRET, req)).toEqual({ who: 'ada', slug: 'hello' });
    expect(req.ctx.actionRuns?.map(run => [run.actionId, run.status, run.elementId])).toEqual([
      ['read', 'completed', 'feed']
    ]);
  });

  it('reads the action of the version being tried, as the page server says it', async () => {
    readAt.length = 0;
    const base = await startRendering();
    const version = { environment: 'production', revision: 7 } as const;
    const req = request();
    req.ctx.spaceDeployment = { ...req.ctx.spaceDeployment, version };
    await resolveWith(base, SECRET, req);
    await resolveWith(base, SECRET, request());

    expect(readAt).toEqual([version, { environment: 'main', revision: 0 }]);
  });

  it('refuses a page server without its secret, and says so', async () => {
    const base = await startRendering();

    await expect(resolveWith(base, 'not-the-secret-of-this-worker-at-all', request())).rejects.toThrow(
      "refused element feed: /_render is asked with the worker's render secret"
    );
  });

  it('refuses to start with a secret too short to be one', () => {
    expect(() =>
      createWorker({
        httpVersion: 1,
        render: { secret: 'short' },
        adapters: {
          space: {
            resolve: () => Promise.resolve({ spaceId: 1 }),
            document: () => Promise.resolve(offlineData),
            action: () => Promise.resolve(undefined)
          }
        }
      })
    ).toThrow('`render.secret` must be at least 32 characters');
  });

  it('is handed to a page server that runs nothing', () => {
    expect(
      engineOnWorker({ render: { url: 'http://worker:8892', secret: SECRET }, realtime: false }).resolveElement
    ).toBeTypeOf('function');
  });
});

describe('a worker’s stats', () => {
  it('answers what it ran, its slots and its health at /_stats, behind its secret', async () => {
    const secret = 'a-stats-secret-of-thirty-two-chars!!';
    const port = await unusedPort();
    worker = createWorker({
      httpVersion: 1,
      stats: { secret, pool: 'worker', instance: 'w-1' },
      adapters: {
        space: {
          resolve: () => Promise.resolve({ spaceId: 1, environment: 'main', revision: 0 }),
          document: () => Promise.resolve(offlineData),
          action: (_spaceId, actionId) => Promise.resolve(actionId === COUNT.id ? COUNT : undefined)
        }
      }
    });
    await worker.listen(port, '127.0.0.1');
    const base = `http://127.0.0.1:${String(port)}`;
    await call(base);
    await fetch(`${base}/_action`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ actionId: 'missing', input: {} })
    });

    const stats = (await (
      await fetch(`${base}/_stats`, { headers: { authorization: `Bearer ${secret}` } })
    ).json()) as {
      pool: string;
      load: { slots: Record<string, { used: number; of: number }> };
      outcomes: { '1m': { runs: number; refusals: Record<string, number> } };
      health: { status: string };
    };

    expect(stats.pool).toBe('worker');
    expect(stats.outcomes['1m'].runs).toBe(1);
    expect(stats.outcomes['1m'].refusals).toEqual({ not_found: 1 });
    expect(stats.load.slots.calls).toEqual({ used: 0, of: 100, environments: {} });
    expect(stats.health.status).toBe('healthy');
    expect((await fetch(`${base}/_stats`)).status).toBe(401);
  });
});

describe('a worker on another origin than its pages', () => {
  const PAGES = 'https://www.example.com';

  /** A worker whose pages are on `PAGES`, on a port of its own; answers where to reach it. */
  const startElsewhere = async (): Promise<string> => {
    const port = await unusedPort();
    worker = createWorker({
      httpVersion: 1,
      adapters: {
        space: {
          resolve: () => Promise.resolve({ spaceId: 1, environment: 'main', revision: 0 }),
          document: () => Promise.resolve(offlineData),
          action: (_spaceId, actionId) => Promise.resolve(actionId === COUNT.id ? COUNT : undefined)
        }
      },
      action: {
        origin: `http://127.0.0.1:${String(port)}`,
        pageOrigins: [PAGES]
      }
    });
    await worker.listen(port, '127.0.0.1');

    return `http://127.0.0.1:${String(port)}`;
  };

  /** A call as a browser on `origin` sends it: its origin said, cross-site. */
  const callFrom = (base: string, origin: string) =>
    fetch(`${base}/_action`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin, 'sec-fetch-site': 'cross-site' },
      body: JSON.stringify({ actionId: COUNT.id, input: {} })
    });

  it('refuses to start without the pages that call it', () => {
    expect(() =>
      createWorker({
        httpVersion: 1,
        adapters: {
          space: {
            resolve: () => Promise.resolve({ spaceId: 1 }),
            document: () => Promise.resolve(offlineData),
            action: () => Promise.resolve(undefined)
          }
        },
        action: { origin: 'https://actions.example.com' }
      })
    ).toThrow('`action.pageOrigins` names none of the pages that call them');
  });

  it('refuses an origin that is not one', () => {
    expect(() => engineOnWorker({ action: { origin: 'https://actions.example.com/calls' } })).toThrow(
      'write the origin alone, as a browser sends it — https://actions.example.com'
    );
  });

  it('answers a listed page’s preflight with its origin and credentials', async () => {
    const base = await startElsewhere();

    const preflight = await fetch(`${base}/_action`, {
      method: 'OPTIONS',
      headers: { origin: PAGES, 'access-control-request-method': 'POST' }
    });

    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('access-control-allow-origin')).toBe(PAGES);
    expect(preflight.headers.get('access-control-allow-credentials')).toBe('true');
  });

  it('runs a listed page’s call, and refuses another site’s', async () => {
    const base = await startElsewhere();

    const own = await callFrom(base, PAGES);
    const foreign = await callFrom(base, 'https://elsewhere.example');

    expect(own.status).toBe(200);
    expect(own.headers.get('access-control-allow-origin')).toBe(PAGES);
    expect(((await own.json()) as { output: { count: number } }).output.count).toBe(1);
    expect(foreign.status).toBe(403);
    expect(foreign.headers.get('access-control-allow-origin')).toBeNull();
  });
});

describe('a page server whose actions run on a worker', () => {
  const space = { resolve: () => Promise.resolve({ spaceId: 1 }), document: () => Promise.resolve(offlineData) };

  it('tells its pages where to call them, runs no action, and serves them their channels itself', () => {
    const engine = engineOnWorker({
      action: { path: '/_calls' },
      realtime: { transport: 'websocket' },
      adapters: { space }
    });

    expect(engine.published).toEqual({
      actionPath: '/_calls',
      realtimePath: '/_realtime',
      realtimeTransport: 'websocket'
    });
    // The channels' stage, and nothing that runs an action: those paths are the worker's.
    expect(engine.endpoints).toHaveLength(1);
    expect(engine.routes).toEqual([]);
    expect(engine.upgrades?.('/_realtime')).toBe(true);
    expect(engine.upgrades?.('/acme/_realtime')).toBe(true);
    expect(engine.upgrades?.('/_action')).toBe(false);
  });

  it('is told the space to serve channels of, or that it serves none — never left serving nothing quietly', () => {
    expect(() => engineOnWorker({})).toThrow('engineOnWorker serves the pages their channels');
    expect(engineOnWorker({ realtime: false }).published).toEqual({ actionPath: '/_action' });
    expect(engineOnWorker({ realtime: false }).endpoints).toEqual([]);
    expect(
      engineOnWorker({ action: { origin: 'https://actions.example.com' }, realtime: false }).published.actionPath
    ).toBe('https://actions.example.com/_action');
  });
});

describe('a worker that keeps some spaces on workers of their own', () => {
  it('hands their requests over as they came, once, and serves the others itself', async () => {
    const kept = await start();
    const keptWorker = worker;
    const port = await unusedPort();
    const front = createWorker({
      httpVersion: 1,
      adapters: {
        space: {
          resolve: (req: SSRRequest) =>
            Promise.resolve({ spaceId: req.hostname.startsWith('kept') ? 1 : 2, environment: 'main', revision: 0 }),
          document: () => Promise.resolve(offlineData),
          action: (_spaceId, actionId) => Promise.resolve(actionId === COUNT.id ? COUNT : undefined)
        }
      },

      forward: spaceId => (spaceId === 1 ? kept : undefined)
    });
    await front.listen(port, '127.0.0.1');
    // By host, as a browser asks it: fetch keeps the host its URL names, so it is said through node:http.
    const ask = (host: string): Promise<{ status: number; json: () => Promise<unknown> }> =>
      new Promise((resolve, reject) => {
        const asking = httpRequest(
          {
            host: '127.0.0.1',
            port,
            path: '/_action',
            method: 'POST',
            headers: { host, 'content-type': 'application/json' }
          },
          answer => {
            const chunks: Buffer[] = [];
            answer.on('data', (chunk: Buffer) => chunks.push(chunk));
            answer.on('end', () => {
              const text = Buffer.concat(chunks).toString('utf8');
              resolve({ status: answer.statusCode ?? 0, json: () => Promise.resolve(JSON.parse(text) as unknown) });
            });
          }
        );
        asking.on('error', reject);
        asking.end(JSON.stringify({ actionId: COUNT.id, input: {} }));
      });

    try {
      const handed = await ask('kept.example.test');
      const here = await ask('other.example.test');

      expect(handed.status).toBe(200);
      expect(((await handed.json()) as { output: { count: number } }).output.count).toBe(1);
      expect(here.status).toBe(200);

      // The kept worker gone: said, never served by the front in its place.
      await keptWorker?.close();
      worker = undefined;
      const gone = await ask('kept.example.test');

      expect(gone.status).toBe(502);
      expect(((await gone.json()) as { error: string }).error).toContain(
        'The worker that serves space 1 did not answer'
      );
    } finally {
      await front.close();
    }
  });
});
