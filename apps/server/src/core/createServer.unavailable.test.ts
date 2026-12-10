import { createServer as createHttpServer } from 'node:http';

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { unusedPort } from '@plitzi/sdk-kernel/http';
import { EMPTY_SCHEMA } from '@plitzi/sdk-shared/schema';
import { EMPTY_STYLE_SCHEMA } from '@plitzi/sdk-shared/style';

import { createServer } from './createServer';
import { createJsonAdapters } from '../adapters/jsonAdapters';
import { withSpace } from './tests/withSpace';

import type { SSRServer } from '../types';
import type { Element, Schema } from '@plitzi/sdk-shared';
import type { Server } from 'node:http';

const PORT = await unusedPort();
const API_PORT = await unusedPort();
const BASE = `http://127.0.0.1:${String(PORT)}`;
const API = `http://127.0.0.1:${String(API_PORT)}`;

const node = (id: string, type: string, items: string[] = [], rootId = 'menu', parentId?: string): Element => ({
  id,
  attributes: {},
  definition: { type, label: id, rootId, items, styleSelectors: { base: '' }, ...(parentId ? { parentId } : {}) }
});

const provider = (id: string, rootId: string, query: string, essential: boolean, items: string[]): Element => ({
  ...node(id, 'apiContainer', items, rootId, rootId),
  attributes: { query, ...(essential ? { essential: true } : {}) },
  definition: { ...node(id, 'apiContainer', items, rootId, rootId).definition, runtime: 'server' }
});

const words = (id: string, rootId: string, parentId: string, content: string): Element => ({
  ...node(id, 'text', [], rootId, parentId),
  attributes: { content }
});

/** A café: its menu waits for the payments service it cannot go without; its blog for a feed it can. */
const schema: Schema = {
  ...EMPTY_SCHEMA.schema,
  flat: {
    menu: { ...node('menu', 'page', ['payments']), attributes: { name: 'Menu', slug: '', folder: '', default: true } },
    payments: provider('payments', 'menu', `${API}/payments`, true, ['price']),
    price: words('price', 'menu', 'payments', 'Today’s prices'),
    blog: { ...node('blog', 'page', ['feed'], 'blog'), attributes: { name: 'Blog', slug: 'blog', folder: '' } },
    feed: provider('feed', 'blog', `${API}/feed`, false, ['post']),
    post: words('post', 'blog', 'feed', 'The blog'),
    // A reservation the bookings service does not have: it answers, 404.
    reserve: {
      ...node('reserve', 'page', ['booking'], 'reserve'),
      attributes: { name: 'Reservation', slug: 'reserve', folder: '' }
    },
    booking: provider('booking', 'reserve', `${API}/bookings/none`, true, ['when']),
    when: words('when', 'reserve', 'booking', 'Your table'),
    down: {
      ...node('down', 'page', ['sorry'], 'down'),
      attributes: { name: 'Down', folder: '', pageType: 'unavailable' }
    },
    sorry: words('sorry', 'down', 'down', 'Back soon: {{ unavailable.reason }}')
  },
  pages: ['menu', 'blog', 'reserve', 'down'],
  rsc: { enabled: true }
};

let api: Server;
let server: SSRServer;
const store = { gone: false };

beforeAll(async () => {
  // Every service the café reads is down — but the bookings one, which answers: that booking is not there.
  api = createHttpServer((req, res) => {
    res.statusCode = req.url?.startsWith('/bookings/') ? 404 : 500;
    res.end('{}');
  });
  await new Promise<void>(resolve => api.listen(API_PORT, '127.0.0.1', resolve));
  const json = createJsonAdapters({
    offlineData: { schema, style: EMPTY_STYLE_SCHEMA },
    deployment: { spaceId: 1, environment: 'production', revision: 1 }
  });
  // The space's stores, which a test takes away.
  const document = json.space.document.bind(json.space);
  const resolve = json.space.resolve.bind(json.space);
  server = createServer({
    port: PORT,
    adapters: withSpace(json, {
      document: (...args) => (store.gone ? Promise.reject(new Error('the store is gone')) : document(...args)),
      resolve: req => (store.gone ? Promise.reject(new Error('the store is gone')) : resolve(req))
    }),
    outbound: { privateOrigins: [API] },
    cache: { ttlMs: 0 }
  });
  await server.listen(PORT, '127.0.0.1');
});

afterAll(async () => {
  await server.close();
  await new Promise(resolve => api.close(resolve));
});

const page = (path: string) => fetch(`${BASE}${path}`, { headers: { accept: 'text/html' } });

describe('the space’s unavailable page', () => {
  // A page whose payments service is down was drawn with its prices empty, as if the café sold nothing.
  it('is drawn in the place of a page whose essential provider failed, at its address, with a 503', async () => {
    const response = await page('/');
    const html = await response.text();

    expect(response.status).toBe(503);
    expect(response.headers.get('retry-after')).toBe('30');
    expect(response.headers.get('x-plitzi-unavailable')).toBe('providerFailed');
    expect(html).toContain('Back soon: providerFailed');
    expect(html).not.toContain('Today’s prices');
  });

  // A 404 is the service answering — the record is not there — not the service failing: a page that cannot be served
  // is one thing, a reservation nobody made another. So is a 401 or a 403, the visitor not let in.
  it('is not drawn where an essential provider’s service answered the request with a 4xx', async () => {
    const response = await page('/reserve');

    expect(response.status).not.toBe(503);
    expect(response.headers.get('x-plitzi-unavailable')).toBeNull();
    expect(await response.text()).not.toContain('Back soon');
  });

  it('is not drawn for a provider the page can go without: its section arrives empty', async () => {
    const response = await page('/blog');

    expect(response.status).toBe(200);
    expect(await response.text()).not.toContain('Back soon');
  });

  // What the offline worker, a CDN or an ingress keeps, for when the server cannot be reached.
  it('is answered as a copy to keep, 200 and cacheable, saying it is down', async () => {
    const response = await page('/_plitzi/unavailable');

    expect(response.status).toBe(200);
    expect(response.headers.get('x-plitzi-unavailable')).toBe('copy');
    expect(await response.text()).toContain('Back soon: down');
  });

  // A page its author drew only for when the space cannot be read: the worker and a CDN, which stand in for a server
  // gone, are given nothing to keep — the server's own copy is kept still.
  it('is no copy for the worker nor a CDN where it is not drawn for a server gone', async () => {
    const down = schema.flat.down;
    down.attributes.unavailableWhen = ['platformDown'];
    try {
      expect((await page('/_plitzi/unavailable')).status).toBe(404);
    } finally {
      Reflect.deleteProperty(down.attributes, 'unavailableWhen');
    }
  });

  // The space unread — its stores gone — answered the server's words: the page it said it wants shown stands in, the
  // copy the server drew of it beside a page it served (once an hour for each host).
  it('stands in, kept, when the server cannot read nor resolve the space', async () => {
    await page('/blog');
    await vi.waitFor(async () => {
      store.gone = true;
      const kept = await page('/blog');
      store.gone = false;
      expect(kept.status).toBe(503);
    });
    store.gone = true;
    try {
      const response = await page('/blog');

      expect(response.status).toBe(503);
      expect(response.headers.get('x-plitzi-unavailable')).toBe('platform');
      expect(await response.text()).toContain('Back soon: down');
    } finally {
      store.gone = false;
    }
  });

  // The copy goes with its space's pages: invalidated — its page changed, removed, or its space deleted — it stands in
  // for nothing until a page served draws it again, of the space as it is then; a space whose page is no longer drawn
  // for its stores gone keeps none.
  it('goes with its space’s pages, and is drawn again only of a page still drawn for its stores gone', async () => {
    const standsIn = async () => {
      store.gone = true;
      try {
        return (await page('/blog')).headers.get('x-plitzi-unavailable') === 'platform';
      } finally {
        store.gone = false;
      }
    };

    await page('/blog');
    await vi.waitFor(async () => expect(await standsIn()).toBe(true));

    expect(server.cache.invalidate({ spaceId: 1 })).toBeGreaterThan(0);
    expect(await standsIn()).toBe(false);

    await page('/blog');
    await vi.waitFor(async () => expect(await standsIn()).toBe(true));

    const down = schema.flat.down;
    down.attributes.unavailableWhen = ['serverDown'];
    try {
      server.cache.invalidate({ spaceId: 1 });
      await page('/blog');
      await new Promise(resolve => setTimeout(resolve, 300));

      expect(await standsIn()).toBe(false);
    } finally {
      Reflect.deleteProperty(down.attributes, 'unavailableWhen');
    }
  });
});
