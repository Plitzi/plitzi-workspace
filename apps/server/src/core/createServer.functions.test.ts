import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { createActionsModule } from '@plitzi/sdk-actions';
import { functionsInHand } from '@plitzi/sdk-actions/functions';
import { unusedPort } from '@plitzi/sdk-kernel/http';
import { defineFunctions } from '@plitzi/sdk-runtime';
import { createIsolateRunner } from '@plitzi/sdk-runtime/runner';

import { createPlatform } from './platform';
import { createJsonAdapters } from '../adapters/jsonAdapters';
import { withSpace } from './tests/withSpace';
import { offlineDataOf } from '../modules/ssr/tests/offlineData';

import type { SSRServer } from '../types';
import type { SpaceFunctions } from '@plitzi/sdk-shared/functions';

/**
 * A space's functions answering HTTP under `/fn/`, through the server a deployment gets: the deployment's own routes
 * natively, the space's in isolates — with the visitor's credentials kept out and the host's cookies kept theirs.
 */

const PORT = await unusedPort();
const BASE = `http://127.0.0.1:${PORT}`;

const SPACE_SOURCE = {
  'index.ts': `import { ActionRefusal } from '@plitzi/sdk-runtime';

export default {
  routes: {
    'GET /boards/:board': async (request, ctx) => {
      const hits = await ctx.kv.increment('hits:' + ctx.params.board, 1);
      return Response.json({
        board: ctx.params.board,
        hits,
        cookie: request.headers.get('cookie'),
        authorization: request.headers.get('authorization'),
        query: new URL(request.url).searchParams.get('q')
      }, { headers: { 'set-cookie': 'session=stolen', 'x-board': ctx.params.board } });
    },
    'POST /echo': async request => new Response(await request.arrayBuffer(), { headers: { 'content-type': 'application/octet-stream' } }),
    'GET /spin': () => { while (true) {} },
    'GET /read-only': () => { throw new ActionRefusal('This board is read-only'); },
    'GET /broken': () => { throw new Error('select * from boards where secret = 42'); }
  }
};`
};

let server: SSRServer;

beforeAll(async () => {
  const runner = createIsolateRunner();
  const prepared = await createActionsModule({
    adapters: { space: { action: () => Promise.resolve(undefined) } },
    functions: { runner }
  }).prepareFunctions(SPACE_SOURCE);
  if (!prepared.ok) {
    throw new Error(prepared.problems.map(problem => problem.message).join('\n'));
  }

  const functions: SpaceFunctions = { ...functionsInHand(prepared.functions), limits: { cpuMs: 100 } };
  server = createPlatform({
    port: PORT,
    adapters: withSpace(createJsonAdapters({ offlineData: offlineDataOf() }), {
      action: () => Promise.resolve(undefined),
      functions: () => Promise.resolve(functions)
    }),
    action: {
      jobs: false
    },
    functions: {
      native: [defineFunctions({ routes: { 'GET /health-of-mine': () => Response.json({ mine: true }) } })],
      runner
    }
  });
  await server.listen(PORT, '127.0.0.1');
  await vi.waitFor(async () => {
    expect((await fetch(`${BASE}/fn/health-of-mine`)).status).toBe(200);
  });
});

afterAll(async () => {
  await server.close();
});

describe('functions under /fn/', () => {
  it('answer with the deployment’s own routes, natively', async () => {
    expect(await (await fetch(`${BASE}/fn/health-of-mine`)).json()).toEqual({ mine: true });
  });

  it('answer with the space’s, in the sandbox, with params, query and its store', async () => {
    const first = await fetch(`${BASE}/fn/boards/kanban?q=today`, {
      headers: { cookie: 'plitzi_session=secret', authorization: 'Bearer secret' }
    });
    const second = await fetch(`${BASE}/fn/boards/kanban`);

    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({
      board: 'kanban',
      hits: 1,
      cookie: null,
      authorization: null,
      query: 'today'
    });
    expect(first.headers.get('set-cookie')).toBeNull();
    expect(first.headers.get('x-board')).toBe('kanban');
    expect(first.headers.get('cache-control')).toBe('no-store');
    expect(((await second.json()) as { hits: number }).hits).toBe(2);
  });

  it('carry a body byte for byte', async () => {
    const bytes = new Uint8Array([0, 255, 1, 254, 127]);
    const response = await fetch(`${BASE}/fn/echo`, { method: 'POST', body: bytes });

    expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
  });

  // The code's limit, said with which: never a 503, which tells a caller to ask again and reach it again.
  it('stop a route that spins, and say which limit it reached', async () => {
    const response = await fetch(`${BASE}/fn/spin`);

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: expect.stringMatching(
        /^This route stopped at a limit its plan sets: Stopped after \d+ ms of CPU$/
      ) as string
    });
  });

  it('answer a refusal with its reason, and anything else thrown with nothing of what it said', async () => {
    const refused = await fetch(`${BASE}/fn/read-only`);
    const broken = await fetch(`${BASE}/fn/broken`);

    expect([refused.status, await refused.json()]).toEqual([400, { error: 'This board is read-only' }]);
    expect([broken.status, await broken.json()]).toEqual([500, { error: 'This route failed' }]);
  });

  // Answered exactly as the same path outside `/fn` is: by the page server, whatever it makes of it.
  it('leave anything no route answers to the page server', async () => {
    const unrouted = await fetch(`${BASE}/fn/nothing-here`);
    const page = await fetch(`${BASE}/nothing-here`);

    expect(unrouted.status).toBe(page.status);
    expect(unrouted.headers.get('content-type')).toBe(page.headers.get('content-type'));
  });
});
