import { createHmac } from 'node:crypto';
import { createServer as createHttpServer } from 'node:http';

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { unusedPort } from '@plitzi/sdk-kernel/http';
import { EMPTY_SCHEMA } from '@plitzi/sdk-shared/schema';
import { EMPTY_STYLE_SCHEMA } from '@plitzi/sdk-shared/style';

import { createServer } from './createServer';
import { createJsonAdapters } from '../adapters/jsonAdapters';

import type { SSRServer } from '../types';
import type { Element, Schema } from '@plitzi/sdk-shared';
import type { Server } from 'node:http';

/**
 * A published page drawn from what a backend answers, kept as published pages are — and dropped when that backend says
 * its data changed (`cache.events`), so the next visitor is drawn what it holds now rather than after the TTL.
 */

const PORT = await unusedPort();
const API_PORT = await unusedPort();
const BASE = `http://127.0.0.1:${PORT}`;
const API = `http://127.0.0.1:${API_PORT}`;
const SECRET = 'the-secret-this-server-shares-with-its-backend';

const node = (id: string, type: string, items: string[] = [], rootId = id, parentId?: string): Element => ({
  id,
  attributes: {},
  definition: { type, label: id, rootId, items, styleSelectors: { base: '' }, ...(parentId ? { parentId } : {}) }
});

const schema: Schema = {
  ...EMPTY_SCHEMA.schema,
  flat: {
    menu: { ...node('menu', 'page', ['dishes']), attributes: { name: 'Menu', slug: '', folder: '', default: true } },
    dishes: {
      ...node('dishes', 'apiContainer', [], 'menu', 'menu'),
      attributes: { query: `${API}/dishes` },
      definition: { ...node('dishes', 'apiContainer', [], 'menu', 'menu').definition, runtime: 'server' }
    }
  },
  pages: ['menu'],
  rsc: { enabled: true }
};

let api: Server;
let server: SSRServer;
let asked = 0;

const event = (body: unknown, secret = SECRET) => {
  const text = JSON.stringify(body);

  return fetch(`${BASE}/_plitzi/cache/events`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-plitzi-signature': createHmac('sha256', secret).update(text).digest('hex')
    },
    body: text
  });
};

const visit = async () => {
  const response = await fetch(`${BASE}/`);
  await response.text();

  return response.headers.get('x-cache');
};

beforeAll(async () => {
  api = createHttpServer((_req, res) => {
    asked++;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ asked }));
  });
  await new Promise<void>(resolve => api.listen(API_PORT, '127.0.0.1', resolve));

  server = createServer({
    port: PORT,
    adapters: createJsonAdapters({
      offlineData: { schema, style: EMPTY_STYLE_SCHEMA },
      deployment: { spaceId: 1, environment: 'production', revision: 1 }
    }),
    cache: { events: { secret: SECRET } },
    outbound: { privateOrigins: [API] }
  });
  await server.listen(PORT, '127.0.0.1');
  await vi.waitFor(async () => {
    expect((await fetch(`${BASE}/`)).status).toBe(200);
  });
});

afterAll(async () => {
  await server.close();
  await new Promise(resolve => api.close(resolve));
});

describe('a backend telling the server its data changed', () => {
  it('has the page drawn again for the next visitor, and kept again after', async () => {
    await visit();
    expect(await visit()).toBe('HIT');
    const before = asked;

    const told = await event({ type: 'pages.changed', hostname: '127.0.0.1' });

    expect(told.status).toBe(200);
    expect(((await told.json()) as { results: { dropped: number }[] }).results[0]?.dropped).toBeGreaterThan(0);
    expect(await visit()).toBe('MISS');
    expect(asked).toBeGreaterThan(before);
    expect(await visit()).toBe('HIT');
  });

  it('drops nothing for an event not signed with the shared secret', async () => {
    await visit();
    const told = await event({ type: 'pages.changed' }, 'a-secret-the-backend-does-not-share-0000');

    expect(told.status).toBe(401);
    expect(await visit()).toBe('HIT');
  });
});

// "Pages: response time" said how slow, never which space nor why: a page drawn says where its time went on every
// server — the proxy logs it per space — and one kept says nothing of a render it did not do.
describe('where a page’s time went', () => {
  it('is said by every page drawn, in production too: the middlewares, the render’s phases and the total', async () => {
    await event({ type: 'pages.changed', hostname: '127.0.0.1' });
    const drawn = await fetch(`${BASE}/`);
    await drawn.text();
    const timing = drawn.headers.get('server-timing') ?? '';

    expect(drawn.headers.get('x-cache')).toBe('MISS');
    expect(timing).toMatch(/(^|, )deployment;dur=\d+/);
    expect(timing).toMatch(/(^|, )rsc;dur=\d+/);
    expect(timing).toMatch(/(^|, )total;dur=\d+$/);

    const kept = await fetch(`${BASE}/`);
    await kept.text();

    expect(kept.headers.get('x-cache')).toBe('HIT');
    expect(kept.headers.get('server-timing') ?? '').not.toMatch(/total;dur=/);
  });
});
