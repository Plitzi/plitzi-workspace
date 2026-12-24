import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { unusedPort } from '@plitzi/sdk-kernel/http';
import { healthStage } from '@plitzi/sdk-kernel/http';
import { statsStage } from '@plitzi/sdk-kernel/stats';
import { createServer } from '@plitzi/sdk-server';

import { buildMCPPipeline, mcpExtensions } from './pipeline';
import { previewStage } from './stages/preview';
import { httpRequest, jsonRpc, RPC_HEADERS } from './tests/httpRequest';

import type { SSRPageAdapters } from '@plitzi/sdk-kernel/types';
import type { SSRServer } from '@plitzi/sdk-server';
import type { OfflineDataRaw, Schema, Style } from '@plitzi/sdk-shared';

const PORT = await unusedPort();
const OPEN_PORT = await unusedPort();

// The sample space `yarn start` serves. A real one, not a stub: the preview endpoint RENDERS, so an empty
// schema would only ever prove that the stage was reached, never that it works.
const SAMPLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dev/sample');
const schema = (JSON.parse(readFileSync(path.join(SAMPLE, 'space.json'), 'utf-8')) as { schema: Schema }).schema;
const style = JSON.parse(readFileSync(path.join(SAMPLE, 'style.json'), 'utf-8')) as Style;
const offline = { schema, style } as unknown as OfflineDataRaw;

// A page of records whose own `notFound` says which addresses show nothing.
const RECORDS = 2;
const withRecords: OfflineDataRaw = {
  ...offline,
  schema: {
    ...schema,
    pages: [...schema.pages, 'record'],
    flat: {
      ...schema.flat,
      record: {
        id: 'record',
        attributes: { name: 'Record', slug: 'r/:slug', notFound: "{{ navigation.routeParams.slug == 'gone' }}" },
        definition: { rootId: 'record', label: 'Record', type: 'page', items: [], styleSelectors: { base: '' } }
      }
    }
  }
};

const adapters = {
  space: {
    resolve: () => Promise.resolve({ spaceId: 1, environment: 'main' as const, revision: 0, pluginNames: [] }),
    document: spaceId => Promise.resolve(spaceId === RECORDS ? withRecords : offline)
  },
  authoring: {
    grant: () => Promise.resolve({ spaceId: 1, scope: 'agent' as const, canWrite: true }),
    schema: { get: () => Promise.resolve(schema) },
    style: { get: () => Promise.resolve(style) }
  }
} satisfies SSRPageAdapters;

// The stages are built per call now (each closes over the options it was given), so what these assert is the
// SHAPE of each pipeline — how many stages, in which slot, and which ones are absent. That the assembled thing
// actually serves is the seam test below, which runs a real page server.
describe('mcpExtensions (what this package hands a page server)', () => {
  // Every stage here gates itself, so all of them belong ahead of the auth middleware chain. Landing one in
  // `data` instead would put it behind that chain and break a caller that legitimately carries no credential.
  it('offers every stage in the preAuth slot and claims no other', () => {
    const extensions = mcpExtensions();

    expect(extensions.preAuth).toHaveLength(3);
    expect(extensions.preAuth?.at(-1)).toBe(previewStage);
    expect(extensions.data).toBeUndefined();
  });
});

describe('buildMCPPipeline (the dedicated MCP server)', () => {
  // The MCP catch-all answers every request that reaches it, so anything that must stay reachable — health probes,
  // static mounts, the widget resource endpoint, the OAuth grant endpoints — has to precede it. Draft-preview is
  // not among them: it renders, which a dedicated MCP server cannot do.
  it('is the eight self-gating stages, health and stats first, then maintenance, and carries no draft-preview', () => {
    const stages = buildMCPPipeline();

    expect(stages.slice(0, 2)).toEqual([healthStage, statsStage]);
    // Third: under maintenance an agent's call is answered before anything reads it.
    expect(stages[2]).toBeTypeOf('function');
    expect(stages).toHaveLength(8);
    expect(stages).not.toContain(previewStage);
  });
});

// The seam the split created: sdk-mcp's stages running inside a page server built by sdk-server, across the
// package boundary. Unit-testing the slot contract cannot catch a pipeline that assembles but does not serve.
describe('mcpExtensions mounted in a real sdk-server page server', () => {
  const server: SSRServer = createServer(
    {
      httpVersion: 1,
      adapters,
      health: { payload: { role: 'ssr+mcp', ok: true } },
      preview: { enabled: true, secret: 'shh' }
    },
    mcpExtensions()
  );
  beforeAll(() => server.listen(PORT, '127.0.0.1'));

  afterAll(() => server.close());

  it('answers the MCP handshake under /mcp', async () => {
    const res = await httpRequest(
      PORT,
      'POST',
      '/mcp',
      RPC_HEADERS,
      jsonRpc('initialize', {
        protocolVersion: '2024-11-05',
        capabilities: {},
        clientInfo: { name: 'embedded', version: '0' }
      })
    );

    expect(res.status).toBe(200);
    expect(res.body).toContain('plitzi-mcp');
  });

  it('keeps serving pages: a route MCP does not claim falls through to the renderer', async () => {
    const res = await httpRequest(PORT, 'GET', '/');

    expect(res.status).toBe(200);
    expect(res.body).toContain('<html');
    expect(res.body).not.toContain('jsonrpc');
  });

  it('still answers the page server health endpoint', async () => {
    const res = await httpRequest(PORT, 'GET', '/health');

    expect(res.status).toBe(200);
    expect(JSON.parse(res.body)).toEqual({ role: 'ssr+mcp', ok: true });
  });

  // A 404 looks like any page in a picture: the status is what tells a record's address from one nobody has.
  it.each([
    ['here', 200],
    ['gone', 404]
  ])('says the status the page answers with at r/%s, the HTML asked for or not', async (slug, status) => {
    const ask = async (includeHtml: boolean) => {
      const body = { spaceId: RECORDS, pageRef: 'record', routeParams: { slug }, includeHtml };
      const headers = { 'Content-Type': 'application/json', 'x-preview-secret': 'shh' };

      return JSON.parse((await httpRequest(PORT, 'POST', '/__preview', headers, JSON.stringify(body))).body) as {
        status?: number;
        html: string;
      };
    };

    expect(await ask(true)).toMatchObject({ status, html: expect.stringContaining('<html') as string });
    expect(await ask(false)).toMatchObject({ status, html: '' });
  });

  it('guards the draft-preview endpoint with the shared secret', async () => {
    const withoutSecret = await httpRequest(
      PORT,
      'POST',
      '/__preview',
      { 'Content-Type': 'application/json' },
      '{"spaceId":1}'
    );

    expect(withoutSecret.status).toBe(403);
  });

  it('renders a draft preview once the secret matches, minting a one-shot token', async () => {
    const res = await httpRequest(
      PORT,
      'POST',
      '/__preview',
      { 'Content-Type': 'application/json', 'x-preview-secret': 'shh' },
      JSON.stringify({ spaceId: 1 })
    );

    expect(res.status).toBe(200);
    const result = JSON.parse(res.body) as { ok: boolean; html: string; token?: string; stateVersion: string };
    expect(result.ok).toBe(true);
    expect(result.html).toContain('<html');
    expect(result.token).toBeTruthy();
    expect(result.stateVersion).toBeTruthy();
  });

  // The write side mints the draft; the read side is sdk-server's, and the token is what joins them across the
  // package boundary. A render carrying it must serve the draft rather than the persisted state.
  it('serves the minted draft back to a render carrying the token, exactly once', async () => {
    const minted = await httpRequest(
      PORT,
      'POST',
      '/__preview',
      { 'Content-Type': 'application/json', 'x-preview-secret': 'shh' },
      JSON.stringify({
        spaceId: 1,
        operations: [{ type: 'patchSettings', settings: { title: 'Drafted title' } }]
      })
    );
    const { token, pagePath } = JSON.parse(minted.body) as { token: string; pagePath: string };

    const first = await httpRequest(PORT, 'GET', `${pagePath}?__pt=${token}`);
    const second = await httpRequest(PORT, 'GET', `${pagePath}?__pt=${token}`);

    expect(first.status).toBe(200);
    expect(first.body).toContain('Drafted title');
    expect(second.body).not.toContain('Drafted title');
  });

  /**
   * The loop the one-shot token cannot support: look, change something, look again.
   *
   * Asserted end to end rather than on the store alone, because the halves live in different packages — this one
   * mints and ends the session, `@plitzi/sdk-server` decides what a render does with the token — and a session that
   * resolves in a unit test but not through a real request is worth nothing to whoever is iterating.
   */
  it('keeps a session draft resolvable until it is ended', async () => {
    const minted = await httpRequest(
      PORT,
      'POST',
      '/__preview',
      { 'Content-Type': 'application/json', 'x-preview-secret': 'shh' },
      JSON.stringify({
        spaceId: 1,
        mode: 'session',
        operations: [{ type: 'patchSettings', settings: { title: 'Session title' } }]
      })
    );
    const { token, pagePath, expiresInMs } = JSON.parse(minted.body) as {
      token: string;
      pagePath: string;
      expiresInMs: number;
    };

    expect(expiresInMs).toBeGreaterThan(60_000);

    const first = await httpRequest(PORT, 'GET', `${pagePath}?__pt=${token}`);
    const reload = await httpRequest(PORT, 'GET', `${pagePath}?__pt=${token}`);

    expect(first.body).toContain('Session title');
    expect(reload.body).toContain('Session title');
    // Unsaved work does not get to be cached by anything between here and the browser, nor indexed by anything else.
    expect(reload.headers['cache-control']).toContain('no-store');
    expect(reload.headers['x-robots-tag']).toContain('noindex');
    expect(String(reload.headers['set-cookie'])).toContain('plitzi_draft=');

    const ended = await httpRequest(
      PORT,
      'POST',
      '/__preview/end',
      { 'Content-Type': 'application/json', 'x-preview-secret': 'shh' },
      JSON.stringify({ token })
    );

    expect(ended.status).toBe(200);
    const after = await httpRequest(PORT, 'GET', `${pagePath}?__pt=${token}`);
    expect(after.body).not.toContain('Session title');
  });

  /** A test runner's session: the page it renders hands the SDK the state bridge alone — a person's session does not. */
  it('renders a session minted for tests with the state bridge, and a person’s without it', async () => {
    const mint = async (mode: 'session' | 'tests') =>
      JSON.parse(
        (
          await httpRequest(
            PORT,
            'POST',
            '/__preview',
            { 'Content-Type': 'application/json', 'x-preview-secret': 'shh' },
            JSON.stringify({ spaceId: 1, mode })
          )
        ).body
      ) as { token: string; pagePath: string };
    const [tests, person] = [await mint('tests'), await mint('session')];

    expect((await httpRequest(PORT, 'GET', `${tests.pagePath}?__pt=${tests.token}`)).body).toContain(
      '"inspector":true'
    );
    expect((await httpRequest(PORT, 'GET', `${person.pagePath}?__pt=${person.token}`)).body).not.toContain(
      '"inspector":true'
    );
  });
});

/**
 * The page server that hosts this endpoint is the one the public reaches — every path of every published site goes to
 * it. A deployment that turned preview on and left the secret out was not running an internal endpoint with one less
 * layer; it was running a public one.
 */
describe('the draft-preview endpoint with no secret configured', () => {
  const server: SSRServer = createServer(
    { httpVersion: 1, adapters, health: { payload: { ok: true } }, preview: { enabled: true } },
    mcpExtensions()
  );
  beforeAll(() => server.listen(OPEN_PORT, '127.0.0.1'));

  afterAll(() => server.close());

  it('refuses every request rather than serving anyone', async () => {
    const res = await httpRequest(
      OPEN_PORT,
      'POST',
      '/__preview',
      { 'Content-Type': 'application/json' },
      '{"spaceId":1}'
    );

    expect(res.status).toBe(403);
  });
});
