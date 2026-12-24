import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { unusedPort } from '@plitzi/sdk-kernel/http';
import { fixedMaintenance, watchMaintenance } from '@plitzi/sdk-kernel/maintenance';

import { createServer } from '../createServer';
import { httpRequest, jsonRpc, RPC_HEADERS } from '../tests/httpRequest';

import type { HttpServer } from '@plitzi/sdk-kernel/http';

/** An agent's call while the deployment is under maintenance: told what happened to it, never that a server is broken. */

const PORT = await unusedPort();
// Watched before the server starts its own: a process has one watch, the first.
const watch = watchMaintenance(
  fixedMaintenance({
    on: true,
    since: new Date().toISOString(),
    message: 'Moving house.',
    until: new Date(Date.now() + 119_000).toISOString()
  })
);
const server: HttpServer = createServer({
  httpVersion: 1,
  adapters: {
    space: {
      resolve: () => Promise.resolve({ spaceId: 1, environment: 'main' as const, revision: 0 }),
      document: () => Promise.resolve(undefined)
    }
  }
});

beforeAll(async () => {
  await watch.ready;
  await server.listen(PORT, '127.0.0.1');
});

afterAll(async () => {
  await server.close();
  watch.stop();
});

describe('the MCP under maintenance', () => {
  it('answers a tool call as its result: nothing was saved, and when to send it again', async () => {
    const call = jsonRpc('tools/call', { name: 'plitzi_apply', arguments: { operations: [] } }, 7);
    const res = await httpRequest(PORT, 'POST', '/', RPC_HEADERS, call);
    const { id, result } = JSON.parse(res.body) as {
      id: number;
      result: { isError: boolean; content: { text: string }[] };
    };

    expect(res.status).toBe(200);
    expect(id).toBe(7);
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toBe(
      'Plitzi is under maintenance: Moving house. This call did nothing — nothing was read or saved. Send it again, unchanged, in about 2 min.'
    );
  });

  it.each([
    ['POST', jsonRpc('tools/list', {})],
    ['POST', 'not json'],
    ['GET', undefined]
  ])('answers anything else 503, in words (%s %s)', async (method, body) => {
    const res = await httpRequest(PORT, method, '/', RPC_HEADERS, body);

    expect(res.status).toBe(503);
    expect(JSON.parse(res.body)).toMatchObject({ error: 'Moving house.', reason: 'maintenance' });
  });
});
