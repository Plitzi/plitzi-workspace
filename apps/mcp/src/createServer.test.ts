import { afterAll, describe, expect, it } from 'vitest';

import { unusedPort } from '@plitzi/sdk-kernel/http';

import { createServer } from './createServer';
import { httpRequest, jsonRpc, RPC_HEADERS } from './tests/httpRequest';

import type { HttpServer } from '@plitzi/sdk-kernel/http';
import type { ServerLogEvent, SSRAdapters } from '@plitzi/sdk-kernel/types';

const PORT = await unusedPort();

const adapters = {
  space: {
    resolve: () => Promise.resolve({ spaceId: 1, environment: 'main' as const, revision: 0 }),
    document: () => Promise.resolve(undefined)
  },
  authoring: { grant: () => Promise.resolve({ spaceId: 1, scope: 'agent' as const, canWrite: true }) }
} satisfies SSRAdapters;

/** What the server said to the sink it was given. */
const said: ServerLogEvent[] = [];

const server: HttpServer = createServer({
  httpVersion: 1,
  adapters,
  health: { payload: { role: 'mcp', ok: true } },
  logLevel: 'info',
  logger: event => {
    said.push(event);
  }
});
await server.listen(PORT, '127.0.0.1');

describe('createServer (dedicated MCP server) — what used to be said elsewhere', () => {
  it('is refused at start, naming where each adapter goes now', () => {
    const loose = { getGrant: adapters.authoring.grant, getSchema: () => Promise.resolve(undefined) };

    expect(() => createServer({ adapters: loose } as never)).toThrow(
      "createServer's adapters do not take getGrant, getSchema: getGrant is adapters.authoring.grant, getSchema is " +
        'adapters.authoring.schema.get.'
    );
  });
});

describe('createServer (dedicated MCP server end-to-end)', () => {
  afterAll(() => server.close());

  // Its `logLevel` and `logger` were never applied: in production it kept the process's default — errors alone, on
  // the console — and a pod's log showed its databases connecting and then nothing, as if it had not started.
  it('says that it listens, at the level and to the sink it was given', () => {
    expect(said.filter(event => event.kind === 'message').map(event => `${event.scope} ${event.message}`)).toContain(
      `MCP HTTP/1.1 - listening on 127.0.0.1:${String(PORT)}`
    );
  });

  it('answers the health endpoint with the configured payload', async () => {
    const res = await httpRequest(PORT, 'GET', '/health');
    expect(res.status).toBe(200);
    expect(JSON.parse(res.body)).toEqual({ role: 'mcp', ok: true });
  });

  it('serves the render view as one self-contained page', async () => {
    const read = jsonRpc('resources/read', { uri: 'ui://plitzi/render.html' }, 2);
    const res = await httpRequest(PORT, 'POST', '/', RPC_HEADERS, read);

    expect(res.status).toBe(200);
    const html = (JSON.parse(res.body) as { result: { contents: { text: string }[] } }).result.contents[0].text;
    // The page carries its app and its styles: it points at nothing, so no asset mount has to exist.
    expect(html).not.toMatch(/<(?:script|link)[^>]+(?:src|href)=/u);
    expect(html).toContain('ui/initialize');
  });

  it('serves the MCP handshake at the root (no /mcp path)', async () => {
    const initialize = jsonRpc('initialize', {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'smoke', version: '0' }
    });
    const res = await httpRequest(PORT, 'POST', '/', RPC_HEADERS, initialize);

    expect(res.status).toBe(200);
    expect(res.body).toContain('plitzi-mcp');
    expect(res.body).toContain('"result"');
  });

  // OAuth is opt-in. Without `oauth` configured this server must stay exactly what it was: no discovery document,
  // no grant endpoints, and a public surface that answers without a token.
  it('mounts no OAuth endpoint when the deployment configured none', async () => {
    const discovery = await httpRequest(PORT, 'GET', '/.well-known/oauth-protected-resource');
    const register = await httpRequest(PORT, 'POST', '/register', { 'Content-Type': 'application/json' }, '{}');

    expect(discovery.status).toBe(404);
    expect(register.status).not.toBe(201);
  });
});
