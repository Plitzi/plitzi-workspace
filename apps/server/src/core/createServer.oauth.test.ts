import { createHash } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { createActionsModule } from '@plitzi/sdk-actions';
import { DEFAULT_FUNCTION_CEILINGS } from '@plitzi/sdk-actions/functions';
import { functionsInHand } from '@plitzi/sdk-actions/functions';
import { unusedPort } from '@plitzi/sdk-kernel/http';
import { createIsolateRunner } from '@plitzi/sdk-runtime/runner';

import { createPlatform } from './platform';
import { createJsonAdapters } from '../adapters/jsonAdapters';
import { withSpace } from './tests/withSpace';
import { offlineDataOf } from '../modules/ssr/tests/offlineData';

import type { SSRServer } from '../types';
import type { SpaceFunctions } from '@plitzi/sdk-shared/functions';

vi.mock('node:dns/promises', () => ({
  lookup: vi.fn(() => Promise.resolve([{ address: '203.0.113.10', family: 4 }]))
}));

/**
 * `ctx.oauth` the whole way, through the server a deployment gets: a space's code in the sandbox declares one connection
 * as data, sends the visitor to consent, the platform answers `/fn/oauth/callback` and keeps the tokens sealed, and the
 * code reaches the provider's API without ever holding one. The provider is a `fetch` of the test's — any provider.
 */

const PORT = await unusedPort();
const BASE = `http://127.0.0.1:${String(PORT)}`;
const ISSUER = 'https://id.example.test';

const codes = new Map<string, string>();
/** The provider's slow endpoint saw its request cut: the code's signal crossed the sandbox as an `abort`. */
const cut: string[] = [];
// The server's own fetch is the global one: the provider's hosts answered here, everything else as it would be.
const realFetch = globalThis.fetch;
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** The provider: OpenID metadata, a token for the verifier its code was issued to, an API for that token. */
const provider = (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
  const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
  const form = new URLSearchParams(typeof init?.body === 'string' ? init.body : '');
  if (url.href === `${ISSUER}/.well-known/openid-configuration`) {
    return Promise.resolve(json({ authorization_endpoint: `${ISSUER}/authorize`, token_endpoint: `${ISSUER}/token` }));
  }

  if (url.href === `${ISSUER}/token`) {
    const challenge = createHash('sha256')
      .update(form.get('code_verifier') ?? '')
      .digest('base64url');
    const known = codes.get(form.get('code') ?? '') === challenge && form.get('client_secret') === 'shh';

    return Promise.resolve(
      known ? json({ access_token: 'the-access', expires_in: 3600 }) : json({ error: 'invalid_grant' }, 400)
    );
  }

  if (url.pathname === '/slow') {
    const signal = init?.signal;

    return new Promise((_resolve, reject) => {
      signal?.addEventListener('abort', () => {
        cut.push(url.searchParams.get('by') ?? '');
        reject(new DOMException('cut', 'AbortError'));
      });
    });
  }

  if (url.href === 'https://api.example.test/me') {
    const auth = new Headers(init?.headers).get('authorization');

    return Promise.resolve(auth === 'Bearer the-access' ? json({ name: 'Ana' }) : json({ error: 'no' }, 401));
  }

  return realFetch(input, init);
};

const SPACE_SOURCE = {
  'index.ts': `export default {
  allow: { hosts: ['api.example.test'] },
  oauth: {
    calendar: { issuer: '${ISSUER}', credential: 'calendar-app', scopes: ['read'] },
    player: { issuer: '${ISSUER}', credential: 'calendar-app', exposeToken: true }
  },
  routes: {
    'GET /connect': async (request, ctx) => {
      const { url } = await ctx.oauth.connect('calendar', { returnTo: '/done', owner: 'space' });
      return new Response(null, { status: 302, headers: { location: url } });
    },
    'GET /me': async (request, ctx) => {
      const answer = await ctx.oauth.fetch('calendar', 'https://api.example.test/me', { owner: 'space' });
      return Response.json({ status: answer.status, body: await answer.json(), connection: await ctx.oauth.status('calendar', { owner: 'space' }) });
    },
    'GET /peek': async (request, ctx) => Response.json({ kept: await ctx.kv.get('plitzi:oauth:token:calendar:space') }),
    'GET /connect-player': async (request, ctx) => {
      const { url } = await ctx.oauth.connect('player', { returnTo: '/', owner: 'space' });
      return new Response(null, { status: 302, headers: { location: url } });
    },
    'GET /callback-url': async (request, ctx) => Response.json({ url: await ctx.oauth.callbackUrl() }),
    'GET /connect-another': async (request, ctx) => {
      const { url } = await ctx.oauth.connect('calendar', { returnTo: '/', owner: 'space', authorizeParams: { prompt: 'select_account' } });
      return new Response(null, { status: 302, headers: { location: url } });
    },
    'GET /unlinked': async (request, ctx) => {
      try {
        await ctx.oauth.fetch('calendar', 'https://api.example.test/me', { owner: 'nobody' });
        return Response.json({ reached: true });
      } catch (error) {
        return Response.json({ name: error.name, code: error.code });
      }
    },
    'GET /unlinked-uncaught': async (request, ctx) => ctx.oauth.fetch('calendar', 'https://api.example.test/me', { owner: 'nobody' }),
    'GET /cut': async (request, ctx) => {
      const by = new URL(request.url).searchParams.get('by');
      const controller = new AbortController();
      setTimeout(() => controller.abort(), 50);
      const pending = by === 'oauth'
        ? ctx.oauth.fetch('calendar', 'https://api.example.test/slow?by=oauth', { owner: 'space', signal: controller.signal })
        : ctx.fetch('https://api.example.test/slow?by=fetch', { signal: controller.signal });
      try {
        await pending;
        return Response.json({ cut: false });
      } catch (error) {
        return Response.json({ cut: true, name: error.name });
      }
    },
    'GET /token': async (request, ctx) => {
      const name = new URL(request.url).searchParams.get('of');
      try {
        return Response.json(await ctx.oauth.token(name, { owner: 'space' }));
      } catch (error) {
        return Response.json({ refused: error.message }, { status: 403 });
      }
    }
  }
};`
};

let server: SSRServer;

beforeAll(async () => {
  vi.stubGlobal('fetch', provider);
  const runner = createIsolateRunner();
  const prepared = await createActionsModule({
    adapters: { space: { action: () => Promise.resolve(undefined) } },
    functions: { runner }
  }).prepareFunctions(SPACE_SOURCE);
  if (!prepared.ok) {
    throw new Error(prepared.problems.map(problem => problem.message).join('\n'));
  }

  // The deployment's ceiling, not the default 100 ms of CPU: a first, cold run under the whole workspace's tests spent
  // more and was stopped — this file is about the connection, not what a route may spend.
  const functions: SpaceFunctions = { ...functionsInHand(prepared.functions), limits: DEFAULT_FUNCTION_CEILINGS };
  server = createPlatform({
    port: PORT,
    adapters: withSpace(createJsonAdapters({ offlineData: offlineDataOf() }), {
      action: () => Promise.resolve(undefined),
      functions: () => Promise.resolve(functions),
      credential: (_spaceId, id) =>
        Promise.resolve(
          id === 'calendar-app' ? { kind: 'custom', values: { clientId: 'app-id', clientSecret: 'shh' } } : undefined
        )
    }),
    action: {
      signingSecret: 'a-deployment-secret-of-32-chars!',
      jobs: false
    },
    functions: { runner }
  });
  await server.listen(PORT, '127.0.0.1');
});

afterAll(async () => {
  await server.close();
  vi.unstubAllGlobals();
});

describe('ctx.oauth through the server', () => {
  it('connects, comes back through the platform, and reaches the API with a token the code never holds', async () => {
    const start = await realFetch(`${BASE}/fn/connect`, { redirect: 'manual' });
    expect(start.status).toBe(302);
    const consent = new URL(start.headers.get('location') ?? '');
    expect(consent.searchParams.get('redirect_uri')).toBe(`${BASE}/fn/oauth/callback`);

    const code = 'code-1';
    codes.set(code, consent.searchParams.get('code_challenge') ?? '');
    const back = await realFetch(
      `${BASE}/fn/oauth/callback?${new URLSearchParams({ state: consent.searchParams.get('state') ?? '', code }).toString()}`,
      { redirect: 'manual' }
    );
    expect(back.status).toBe(303);
    expect(back.headers.get('location')).toBe(`${BASE}/done?oauth=calendar&oauth_result=connected`);

    expect(await (await realFetch(`${BASE}/fn/me`)).json()).toEqual({
      status: 200,
      body: { name: 'Ana' },
      connection: { connected: true, expiresAt: expect.any(Number) as unknown }
    });
    const { kept } = (await (await realFetch(`${BASE}/fn/peek`)).json()) as { kept: unknown };
    expect(typeof kept).toBe('string');
    expect(String(kept)).not.toContain('the-access');
  });

  it('hands the code the access token of a connection that exposes it, and of no other', async () => {
    const consent = new URL(
      (await realFetch(`${BASE}/fn/connect-player`, { redirect: 'manual' })).headers.get('location') ?? ''
    );
    codes.set('code-2', consent.searchParams.get('code_challenge') ?? '');
    await realFetch(
      `${BASE}/fn/oauth/callback?${new URLSearchParams({ state: consent.searchParams.get('state') ?? '', code: 'code-2' }).toString()}`,
      { redirect: 'manual' }
    );

    expect(await (await realFetch(`${BASE}/fn/token?of=player`)).json()).toEqual({
      token: 'the-access',
      type: 'Bearer',
      expiresAt: expect.any(Number) as unknown
    });
    expect(await (await realFetch(`${BASE}/fn/token?of=calendar`)).json()).toEqual({
      refused: expect.stringContaining('keeps its token on the server') as unknown
    });
  });

  it('says the callback address from the sandbox, the one connect hands the provider', async () => {
    expect(await (await realFetch(`${BASE}/fn/callback-url`)).json()).toEqual({ url: `${BASE}/fn/oauth/callback` });
  });

  it('asks the provider for what one consent adds, from the sandbox', async () => {
    const consent = new URL(
      (await realFetch(`${BASE}/fn/connect-another`, { redirect: 'manual' })).headers.get('location') ?? ''
    );

    expect(consent.searchParams.get('prompt')).toBe('select_account');
  });

  /** A refusal of the platform's crosses the sandbox as one: caught by its code, or answered as a refusal. */
  it('refuses a connection nobody made as a refusal with its code, inside the code and out of it', async () => {
    expect(await (await realFetch(`${BASE}/fn/unlinked`)).json()).toEqual({
      name: 'ActionRefusal',
      code: 'oauth-not-connected'
    });

    const uncaught = await realFetch(`${BASE}/fn/unlinked-uncaught`);
    expect(uncaught.status).toBe(400);
    expect(await uncaught.json()).toEqual({ error: expect.stringContaining('Not connected to "calendar"') as unknown });
  });

  it('cuts a request short when the code’s signal aborts, across the sandbox', async () => {
    for (const by of ['oauth', 'fetch']) {
      expect(await (await realFetch(`${BASE}/fn/cut?by=${by}`)).json()).toEqual({ cut: true, name: 'AbortError' });
    }

    await vi.waitFor(() => {
      expect(cut).toEqual(['oauth', 'fetch']);
    });
  });

  it('answers a visit back with no consent under way, sending the visitor nowhere', async () => {
    const stray = await realFetch(`${BASE}/fn/oauth/callback?state=nobody&code=x`, { redirect: 'manual' });

    expect(stray.status).toBe(400);
    expect(await stray.text()).toContain('expired or was already used');
  });
});
