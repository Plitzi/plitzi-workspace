import { describe, expect, it, vi } from 'vitest';

import { serverLog } from '@plitzi/sdk-kernel/log';
import { ActionRefusal, defineFunctions } from '@plitzi/sdk-runtime';

import { actionLookupsOf } from '../engine/configSeam';
import { createActionsModule } from '../engine/module';

import type { RouteRunRecord } from './routes';
import type { ActionLookups, ActionRealtime } from '../engine/types';
import type { ActionLookupsConfig } from '../types';
import type { ActionEntry, ElementInteraction, SSRUser } from '@plitzi/sdk-shared';
import type { FunctionContext, FunctionTask } from '@plitzi/sdk-shared/functions';

const node = (id: string, overrides: Partial<ElementInteraction> = {}): ElementInteraction => ({
  id,
  title: id,
  type: 'task',
  action: '',
  params: {},
  preview: {},
  elementId: null,
  beforeNode: '',
  afterNode: '',
  flowId: 'flow',
  enabled: true,
  ...overrides
});

const entryFor = (action: string): ActionEntry => ({
  id: 'probe',
  document: {
    name: 'Probe',
    output: { value: { type: 'json' } },
    nodes: {
      start: node('start', { type: 'trigger', action: 'call', params: { access: 'public' }, afterNode: 'probe' }),
      probe: node('probe', { action, afterNode: 'ret' }),
      ret: node('ret', { action: 'flow.output', params: { values: '{"value": {{ probe|json_encode }}}' } })
    }
  }
});

const USER: SSRUser = {
  token: 'session-token-never-for-functions',
  id: 7,
  username: 'ana',
  email: 'ana@example.com',
  verified: true,
  permissions: ['spaceUpdate'],
  roles: ['editor']
};

/** Runs one task of a space's functions through a real actions module, and answers what it returned. */
const runProbe = async (
  run: (ctx: FunctionContext) => unknown,
  {
    hosts = [],
    fetchImpl,
    credential,
    getData,
    getVisitor,
    realtime,
    measureNative = false
  }: {
    hosts?: string[];
    fetchImpl?: typeof fetch;
    credential?: Record<string, string>;
    getData?: ActionLookups['getData'];
    getVisitor?: ActionLookupsConfig['getVisitor'];
    realtime?: ActionRealtime;
    measureNative?: boolean;
  } = {}
) => {
  const probe: FunctionTask<Record<string, never>> = {
    namespace: 'probe',
    action: 'run',
    title: 'Probe',
    params: {},
    run: (_params, ctx) => run(ctx)
  };
  const module = createActionsModule({
    lookups: {
      getAction: () => Promise.resolve(undefined),
      getCredential: () => Promise.resolve(credential),
      ...(getData ? { getData } : {}),
      // Through the seam a deployment's lookup goes through: what it answers, filtered as code would read it.
      ...(getVisitor
        ? { getVisitor: actionLookupsOf({ getAction: () => Promise.resolve(undefined), getVisitor }).getVisitor }
        : {})
    },
    functions: { native: [defineFunctions({ allow: { hosts }, tasks: [probe] })], measureNative },
    ...(fetchImpl ? { fetchImpl } : {}),
    ...(realtime ? { realtime } : {})
  });
  const result = await module.runAction({
    entry: entryFor('probe.run'),
    input: {},
    callerId: 'user:7',
    user: USER,
    spaceId: 3,
    environment: 'main',
    trigger: 'call',
    runId: 'run-1',
    at: { environment: 'production', revision: 4 }
  });

  return result;
};

describe('a function’s context', () => {
  it('knows who asked, and never holds their session', async () => {
    const result = await runProbe(ctx => ({ user: ctx.user, callerId: ctx.callerId, spaceId: ctx.spaceId }));

    expect(result.output.value).toEqual({
      user: {
        id: 7,
        username: 'ana',
        email: 'ana@example.com',
        verified: true,
        permissions: ['spaceUpdate'],
        roles: ['editor']
      },
      callerId: 'user:7',
      spaceId: 3
    });
    expect(JSON.stringify(result)).not.toContain('session-token-never-for-functions');
  });

  it('fetches only the hosts the space declared', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(new Response('{"ok":true}')));
    const allowed = await runProbe(async ctx => (await ctx.fetch('https://api.example.com/x')).status, {
      hosts: ['api.example.com'],
      fetchImpl
    });
    const refused = await runProbe(async ctx => (await ctx.fetch('https://other.example.com/x')).status, {
      hosts: ['api.example.com'],
      fetchImpl
    });

    expect(allowed.output.value).toBe(200);
    expect(refused.status).toBe('failed');
    expect(JSON.stringify(refused.trace)).toContain('not among the hosts');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('takes a wildcard for every subdomain, and not the domain itself', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(new Response('{}')));
    const sub = await runProbe(async ctx => (await ctx.fetch('https://eu.api.example.com/')).status, {
      hosts: ['*.api.example.com'],
      fetchImpl
    });
    const bare = await runProbe(async ctx => (await ctx.fetch('https://api.example.com/')).status, {
      hosts: ['*.api.example.com'],
      fetchImpl
    });

    expect(sub.output.value).toBe(200);
    expect(bare.status).toBe('failed');
  });

  it('writes a credential into the request where it says so, and the code never sees the value', async () => {
    const secret = 'sk-live-functions-0123';
    const fetchImpl = vi.fn((_url: string | URL | Request, init?: RequestInit) =>
      Promise.resolve(
        new Response(new Headers(init?.headers).get('authorization') === `Bearer ${secret}` ? 'yes' : 'no')
      )
    );
    const result = await runProbe(
      async ctx => {
        const response = await ctx.fetch('https://api.example.com/charges', {
          credential: 'stripe',
          headers: { authorization: 'Bearer {{ credential.apiKey }}' }
        });

        return response.text();
      },
      { hosts: ['api.example.com'], fetchImpl, credential: { apiKey: secret } }
    );

    expect(result.output.value).toBe('yes');
    expect(JSON.stringify(result)).not.toContain(secret);
  });

  it('keeps the outbound guard even for a declared host', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(new Response('{}')));
    const result = await runProbe(async ctx => (await ctx.fetch('http://localhost/admin')).status, {
      hosts: ['localhost'],
      fetchImpl
    });

    expect(result.status).toBe('failed');
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe('ctx.data', () => {
  const errorOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

  it('reads one file of the space’s data, parsed, as of the run’s version — looked up once per run', async () => {
    const getData = vi.fn(() => Promise.resolve({ 'prices.json': '{"cost": 4}', 'notes.json': '{ nope' }));
    const result = await runProbe(
      async ctx => {
        // The file this test wrote: its shape is known here, and nowhere a type could carry it.
        const first = (await ctx.data('prices.json')) as { cost: number };
        first.cost = 99;

        return {
          again: await ctx.data('prices.json'),
          missing: await ctx.data('/data/prices.json').then(() => 'read', errorOf),
          broken: await ctx.data('notes.json').then(() => 'read', errorOf)
        };
      },
      { getData }
    );

    expect(result.output.value).toEqual({
      again: { cost: 4 },
      missing: expect.stringContaining('"/data/prices.json" is not a file of this space\'s data') as string,
      broken: expect.stringContaining('is not JSON') as string
    });
    expect(getData).toHaveBeenCalledTimes(1);
    expect(getData).toHaveBeenCalledWith(3, { environment: 'production', revision: 4 });
  });

  it('is refused, saying why, on a server that keeps no data', async () => {
    const result = await runProbe(ctx => ctx.data('prices.json').then(() => 'read', errorOf));

    expect(result.output.value).toContain('This server keeps no data for its spaces');
  });
});

describe('ctx.presence', () => {
  /** a project counted a room's listeners by the pages' own heartbeats in kv: the server knows who is connected. */
  it('says who is on a topic of the space’s presence channels, as the server counts them', async () => {
    const presence = vi.fn(() =>
      Promise.resolve({ count: 1, members: [{ from: 'c-1', user: { id: 7, name: 'ana' }, since: 1_000 }] })
    );
    const realtime: ActionRealtime = {
      publish: () => Promise.resolve(),
      grant: () => Promise.resolve('g'),
      revoke: () => Promise.resolve(),
      presence
    };

    const result = await runProbe(ctx => ctx.presence('room:night-drive'), { realtime });

    expect(result.output.value).toEqual({
      count: 1,
      members: [{ from: 'c-1', user: { id: 7, name: 'ana' }, since: 1_000 }]
    });
    expect(presence).toHaveBeenCalledWith({ spaceId: 3, environment: 'main' }, 'room:night-drive');
  });

  it('is refused, saying why, on a server with no channels', async () => {
    const result = await runProbe(ctx =>
      ctx.presence('room:x').then(
        () => 'counted',
        (error: unknown) => (error instanceof Error ? error.message : String(error))
      )
    );

    expect(result.output.value).toContain('no realtime channels');
  });
});

describe('ctx.visitors', () => {
  /** a project kept its own copy of every profile in kv, written from `ctx.user`, to show one person to another. */
  it('reads one person of the space, its public fields alone — an email the deployment answered never reaches code', async () => {
    const getVisitor = vi.fn((_space: number, _environment: string, who: string | number) =>
      Promise.resolve(
        who === 'mika' ? { id: 9, username: 'mika', name: 'Mika', email: 'mika@example.com', roles: ['dj'] } : undefined
      )
    );

    const result = await runProbe(
      async ctx => ({ mika: await ctx.visitors.get('mika'), nobody: await ctx.visitors.get(42) }),
      {
        getVisitor
      }
    );

    expect(result.output.value).toEqual({ mika: { id: 9, username: 'mika', name: 'Mika' } });
    expect(getVisitor).toHaveBeenCalledWith(3, 'main', 42);
  });

  it('is refused, saying why, on a server that tells no visitor apart', async () => {
    const result = await runProbe(ctx =>
      ctx.visitors.get('mika').then(
        () => 'read',
        (error: unknown) => (error instanceof Error ? error.message : String(error))
      )
    );

    expect(result.output.value).toContain('tells no visitor apart');
  });
});

// A project's server runs the space's functions natively; what a sandbox would stop is said as it happens.
describe('a native function measured as a sandbox would hold it', () => {
  const manyCalls = async (ctx: FunctionContext) => {
    for (let index = 0; index < 120; index++) {
      await ctx.kv.get(`key-${String(index)}`);
    }

    return 'done';
  };

  it('says the first limit it goes past, naming it and what hosted would answer, once a task', async () => {
    const warn = vi.spyOn(serverLog, 'warn').mockImplementation(() => undefined);
    await runProbe(manyCalls, { measureNative: true });
    await runProbe(manyCalls, { measureNative: true });
    const said = warn.mock.calls.filter(([scope]) => scope === 'Functions').map(([, message]) => message);
    warn.mockRestore();

    expect(said).toHaveLength(1);
    expect(said[0]).toContain('probe.run spent 120 calls to the platform, and a sandbox stops one at 100 (`calls`)');
    expect(said[0]).toContain('Made more than the 100 calls to the platform it may');
  });

  it('measures nothing on a server that does not ask it to', async () => {
    const warn = vi.spyOn(serverLog, 'warn').mockImplementation(() => undefined);
    const result = await runProbe(manyCalls);
    const said = warn.mock.calls.filter(([scope]) => scope === 'Functions');
    warn.mockRestore();

    expect(result.output.value).toBe('done');
    expect(said).toHaveLength(0);
  });
});

// A route on a tenant's address ran as the space's: no `ctx.tenant`, and the space's own `kv` — not the tenant's.
describe('a route of a space that serves many tenants', () => {
  const module = createActionsModule({
    lookups: { getAction: () => Promise.resolve(undefined) },
    functions: {
      native: [
        defineFunctions({
          routes: {
            'POST /note': async (request, ctx) => {
              await ctx.kv.set('note', await request.text());

              return new Response(null, { status: 204 });
            },
            'GET /note': async (_request, ctx) =>
              Response.json({ tenant: ctx.tenant ?? null, note: (await ctx.kv.get('note')) ?? null })
          }
        })
      ]
    }
  });
  const visit = (tenant?: { id: string; slug: string }) => ({
    spaceId: 3,
    environment: 'main' as const,
    callerId: 'ip:1',
    ...(tenant ? { tenant } : {}),
    signal: new AbortController().signal
  });
  const lola = { id: 't-lola', slug: 'lola' };
  const ask = async (method: string, tenant?: { id: string; slug: string }, body?: string) => {
    const route = await module.routeFor(visit(tenant), method, '/note');
    const answer = await route?.handle(
      new Request('https://space.example/fn/note', { method, ...(body ? { body } : {}) })
    );

    return answer?.response;
  };

  it('runs for the tenant its address named, with that tenant’s kv and no other’s', async () => {
    expect((await ask('POST', lola, 'lola’s'))?.status).toBe(204);

    // A server that keeps no tenants knows no plan of theirs: the code reads what its address named, holding nothing.
    expect(await (await ask('GET', lola))?.json()).toEqual({ tenant: { ...lola, features: [] }, note: 'lola’s' });
    expect(await (await ask('GET', { id: 't-north', slug: 'north' }))?.json()).toEqual({
      tenant: { id: 't-north', slug: 'north', features: [] },
      note: null
    });
    // The space's own address: no tenant, and its own kv, where the tenant's note never was.
    expect(await (await ask('GET'))?.json()).toEqual({ tenant: null, note: null });
    expect(await module.kv(3, 'main').get('note')).toBeUndefined();
  });
});

// A route that failed every time was counted nowhere — no error rate, no alert, a 500 in a log alone: each request to
// one is now a run of kind `route`, ending as its answer says.
describe('the runs a route is counted by', () => {
  const said = vi.spyOn(serverLog, 'error').mockImplementation(() => undefined);
  const onRoute = vi.fn<(record: RouteRunRecord) => void>();
  const module = createActionsModule({
    lookups: { getAction: () => Promise.resolve(undefined) },
    onRoute,
    functions: {
      native: [
        defineFunctions({
          routes: {
            'GET /ok': () => new Response('ok'),
            'GET /broken': () => {
              throw new Error('the code broke');
            },
            'GET /refused': () => {
              throw new ActionRefusal('not for you');
            }
          }
        })
      ]
    }
  });
  const ask = async (path: string) => {
    const route = await module.routeFor(
      { spaceId: 3, environment: 'main', callerId: 'ip:1', signal: new AbortController().signal },
      'GET',
      path
    );

    return (await route?.handle(new Request(`https://space.example/fn${path}`)))?.response.status;
  };

  it('counts an answer as a run, a fault as a failed one, and a refusal as the code’s own', async () => {
    expect(await ask('/ok')).toBe(200);
    expect(await ask('/broken')).toBe(500);
    expect(await ask('/refused')).toBe(400);

    expect(onRoute.mock.calls.map(([record]) => [record.name, record.end, record.spaceId])).toEqual([
      ['GET /ok', undefined, 3],
      ['GET /broken', { failed: 'error' }, 3],
      ['GET /refused', { refused: true }, 3]
    ]);
    expect(said).toHaveBeenCalledOnce();
  });
});
