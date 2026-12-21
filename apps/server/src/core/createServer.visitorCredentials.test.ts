import { createServer as createHttpServer } from 'node:http';

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { unusedPort } from '@plitzi/sdk-kernel/http';
import { EMPTY_SCHEMA } from '@plitzi/sdk-shared/schema';
import { EMPTY_STYLE_SCHEMA } from '@plitzi/sdk-shared/style';

import { createServer } from './createServer';
import { createJsonAdapters } from '../adapters/jsonAdapters';
import { ssrPaintedCookieName } from '../helpers/paintedCookie';

import type { SSRServer } from '../types';
import type { Element, Schema } from '@plitzi/sdk-shared';
import type { Server } from 'node:http';

/**
 * A server provider that asks the deployment's own API as the visitor: the page arrives with that visitor's data, read
 * with their session, from where the server reaches the API — and is kept for nobody, published or not.
 */

const PORT = await unusedPort();
const API_PORT = await unusedPort();
const BASE = `http://127.0.0.1:${PORT}`;
const API = 'https://api.example.test';

const node = (id: string, type: string, items: string[] = [], parentId?: string): Element => ({
  id,
  attributes: {},
  definition: {
    type,
    label: id,
    rootId: 'home',
    items,
    styleSelectors: { base: '' },
    ...(parentId ? { parentId } : {})
  }
});

const schema: Schema = {
  ...EMPTY_SCHEMA.schema,
  flat: {
    home: { ...node('home', 'page', ['me', 'ws']), attributes: { name: 'Home', slug: '', folder: '', default: true } },
    me: {
      ...node('me', 'apiContainer', [], 'home'),
      attributes: { query: `${API}/me`, credentials: 'include' },
      definition: { ...node('me', 'apiContainer', [], 'home').definition, runtime: 'server' }
    },
    // The workspace the page starts on, from the state the space paints (`settings.paintedState`).
    ws: {
      ...node('ws', 'apiContainer', [], 'home'),
      attributes: { query: `${API}/workspaces/{{ state.workspace.id }}`, credentials: 'include' },
      definition: { ...node('ws', 'apiContainer', [], 'home').definition, runtime: 'server' }
    },
    catalogue: {
      ...node('catalogue', 'page', ['shelf']),
      attributes: { name: 'Catalogue', slug: 'catalogue', folder: '' }
    },
    // Asked as nobody: the same API, reached on this network all the same — its public address may be one this server
    // cannot reach.
    shelf: {
      ...node('shelf', 'apiContainer', [], 'catalogue'),
      attributes: { query: `${API}/catalogue` },
      definition: { ...node('shelf', 'apiContainer', [], 'catalogue').definition, runtime: 'server' }
    }
  },
  pages: ['home', 'catalogue'],
  settings: { ...EMPTY_SCHEMA.schema.settings, keepState: true, paintedState: ['workspace'] },
  rsc: { enabled: true }
};

let api: Server;
let server: SSRServer;
const asked: { url?: string; cookie?: string; host?: string; proto?: string | string[] }[] = [];

beforeAll(async () => {
  api = createHttpServer((req, res) => {
    asked.push({
      url: req.url,
      cookie: req.headers.cookie,
      host: req.headers.host,
      proto: req.headers['x-forwarded-proto']
    });
    const session = /session=([^;]+)/.exec(req.headers.cookie ?? '')?.[1];
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ name: session ? `ana-${session}` : 'stranger', path: req.url }));
  });
  await new Promise<void>(resolve => api.listen(API_PORT, '127.0.0.1', resolve));

  server = createServer({
    port: PORT,
    // Published, so the page cache is on: that it keeps nothing is part of what is asserted.
    adapters: createJsonAdapters({
      offlineData: { schema, style: EMPTY_STYLE_SCHEMA },
      deployment: { spaceId: 1, environment: 'production', revision: 0 }
    }),
    rsc: {
      visitorCredentials: {
        origins: [API],
        via: { [API]: `http://127.0.0.1:${String(API_PORT)}` },
        cookies: ['session']
      }
    }
  });
  await server.listen(PORT, '127.0.0.1');
  await vi.waitFor(async () => {
    expect((await fetch(`${BASE}/`)).status).toBe(200);
  });
  asked.length = 0;
});

afterAll(async () => {
  await server.close();
  await new Promise(resolve => api.close(resolve));
});

describe('a server provider asking as the visitor', () => {
  // Reached on this server's network, addressed as the public edge delivers it: what the API names the session by.
  it('draws the page with the visitor’s own data, read with their session alone from where the API is reached', async () => {
    const page = await fetch(`${BASE}/`, { headers: { cookie: 'session=s1; theme=dark' } });

    expect(await page.text()).toContain('ana-s1');
    // No workspace painted yet: that provider asks nothing, as the browser does not until one is picked.
    expect(asked).toEqual([{ url: '/me', cookie: 'session=s1', host: 'api.example.test', proto: 'https' }]);
  });

  it('asks for the workspace the page starts on, as the state the space paints holds it', async () => {
    asked.length = 0;
    const painted = encodeURIComponent(JSON.stringify({ owner: '', values: { workspace: { id: 7 } } }));
    await fetch(`${BASE}/`, {
      headers: { cookie: `session=s4; ${ssrPaintedCookieName(`127.0.0.1:${String(PORT)}`)}=${painted}` }
    });

    expect(asked.map(({ url }) => url).toSorted()).toEqual(['/me', '/workspaces/7']);
  });

  it('keeps the page for nobody: the next visitor, and the same one a moment later, are read again', async () => {
    const first = await fetch(`${BASE}/`, { headers: { cookie: 'session=s2' } });
    const again = await fetch(`${BASE}/`, { headers: { cookie: 'session=s2' } });
    const other = await fetch(`${BASE}/`, { headers: { cookie: 'session=s3' } });

    expect(first.headers.get('x-cache')).toBe('MISS');
    expect(again.headers.get('x-cache')).toBe('MISS');
    expect(await other.text()).toContain('ana-s3');
  });
});

describe('a server provider asking as nobody', () => {
  it('reaches the API where the server does, with no cookie, and the page is kept', async () => {
    asked.length = 0;
    const first = await fetch(`${BASE}/catalogue`, { headers: { cookie: 'session=s5' } });
    const again = await fetch(`${BASE}/catalogue`, { headers: { cookie: 'session=s6' } });

    expect(first.status).toBe(200);
    expect(await first.text()).toContain('/catalogue');
    // However often it is read again behind the kept page, never with the visitor's session.
    expect(new Set(asked.map(one => JSON.stringify(one)))).toEqual(
      new Set([JSON.stringify({ url: '/catalogue', host: 'api.example.test', proto: 'https' })])
    );
    expect(again.headers.get('x-cache')).toBe('HIT');
  });
});
