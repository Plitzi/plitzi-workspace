import { createHash } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { unusedPort } from '@plitzi/sdk-kernel/http';
import { EMPTY_SCHEMA } from '@plitzi/sdk-shared/schema';
import { EMPTY_STYLE_SCHEMA } from '@plitzi/sdk-shared/style';

import { createServer } from './createServer';
import { createJsonAdapters } from '../adapters/jsonAdapters';

import type { SSRServer } from '../types';
import type { Element, Schema, SpaceMaintenance, SSRUser } from '@plitzi/sdk-shared';

/**
 * A space's environment under maintenance: its visitors are drawn its maintenance page — the one marked, designed like
 * any other — at whatever address, with a 503 nothing keeps; its own people, an author's preview and whoever holds the
 * link see its pages as they are; every call is answered 503 in words, theirs too — nothing of it runs; and a space
 * with no maintenance page gets the server's.
 */

const PORT = await unusedPort();
const BASE = `http://127.0.0.1:${PORT}`;
const TOKEN = 'the-link-a-designer-was-sent';

const node = (id: string, type: string, rootId: string, items: string[] = [], parentId?: string): Element => ({
  id,
  attributes: {},
  definition: { type, label: id, rootId, items, styleSelectors: { base: '' }, ...(parentId ? { parentId } : {}) }
});

const page = (
  id: string,
  slug: string,
  text: string,
  extra: Record<string, unknown> = {}
): Record<string, Element> => ({
  [id]: { ...node(id, 'page', id, [`${id}-text`]), attributes: { name: id, slug, folder: '', ...extra } },
  [`${id}-text`]: { ...node(`${id}-text`, 'text', id, [], id), attributes: { content: text } }
});

const withPage: Schema = {
  ...EMPTY_SCHEMA.schema,
  flat: {
    ...page('home', '', 'Welcome to the bakery', { default: true }),
    ...page('menu', 'menu', 'Today we bake rye'),
    ...page('closed', 'closed', 'Back with fresh bread soon', { pageType: 'maintenance' }),
    closed: {
      ...node('closed', 'page', 'closed', ['closed-text', 'closed-said']),
      attributes: { name: 'closed', folder: '', pageType: 'maintenance' }
    },
    // What this maintenance is about, as its owner began it: the page reads it as a global.
    'closed-said': {
      ...node('closed-said', 'text', 'closed', [], 'closed'),
      attributes: { content: 'Today: {{ maintenance.message }}' }
    }
  },
  pages: ['home', 'menu', 'closed']
};

const withoutPage: Schema = {
  ...EMPTY_SCHEMA.schema,
  flat: page('home', '', 'Welcome to the bakery', { default: true }),
  pages: ['home']
};

let maintenance: SpaceMaintenance | undefined;
/** The revision resolved: 1 is a published version of the space with no maintenance page — each kept apart. */
let revision = 0;
const OWNER: SSRUser = {
  id: 7,
  username: 'owner',
  email: 'owner@example.com',
  verified: true,
  permissions: [],
  roles: [],
  token: 'owner'
};
let server: SSRServer;

beforeAll(async () => {
  const adapters = createJsonAdapters({
    offlineData: (_spaceId, _environment, at) => ({
      schema: at === 1 ? withoutPage : withPage,
      style: EMPTY_STYLE_SCHEMA
    }),
    deployment: { spaceId: 1, environment: 'production', revision: 0 }
  });
  server = createServer({
    port: PORT,
    adapters: {
      ...adapters,
      space: {
        ...adapters.space,
        resolve: () =>
          Promise.resolve({
            spaceId: 1,
            environment: 'production',
            revision,
            ...(maintenance ? { maintenance } : {})
          }),
        member: (spaceId, user) => Promise.resolve(spaceId === 1 && user.id === OWNER.id)
      }
    },
    // Who a request is, for the test: the owner by a header — as a session would make them.
    middlewares: [
      (req, _res, next) => {
        if (req.headers['x-test-user'] === 'owner') {
          req.ctx.user = OWNER;
        }

        return next();
      }
    ]
  });
  await server.listen(PORT, '127.0.0.1');
  await vi.waitFor(async () => {
    expect((await fetch(`${BASE}/`)).status).toBe(200);
  });
  maintenance = {
    since: '2026-12-05T10:00:00.000Z',
    message: 'Moving the oven',
    bypass: createHash('sha256').update(TOKEN).digest('hex')
  };
});

afterAll(async () => {
  await server.close();
});

describe('a space under maintenance', () => {
  it('draws its visitors its maintenance page at any address, with a 503 nothing keeps', async () => {
    for (const address of ['/', '/menu', '/nowhere']) {
      const answered = await fetch(`${BASE}${address}`, { redirect: 'manual' });
      const html = await answered.text();

      expect([address, answered.status]).toEqual([address, 503]);
      expect(html).toContain('Back with fresh bread soon');
      expect(html).toContain('Today: Moving the oven');
      expect(html).not.toContain('Today we bake rye');
      expect(answered.headers.get('retry-after')).toBe('300');
      expect(answered.headers.get('cache-control')).toContain('no-store');
      // Never indexed, whatever the page's own robots say.
      expect(answered.headers.get('x-robots-tag')).toBe('noindex, nofollow');
      // A maintenance the server answers itself: the offline worker leaves it as it is.
      expect(answered.headers.get('x-plitzi-maintenance')).toBe('space');
      // The browser is told it is under maintenance — never the link's token, not even hashed.
      expect(html).toContain('Moving the oven');
      expect(html).not.toContain(maintenance?.bypass ?? '');
    }
  });

  it('lets the link’s holder through — leaving a cookie — and the space’s own people', async () => {
    const linked = await fetch(`${BASE}/menu?plitzi-maintenance=${TOKEN}`);
    expect(linked.status).toBe(200);
    expect(await linked.text()).toContain('Today we bake rye');
    const cookie = linked.headers.get('set-cookie') ?? '';
    expect(cookie).toContain(`plitzi-space-maintenance=${TOKEN}`);

    const withCookie = await fetch(`${BASE}/menu`, { headers: { cookie: `plitzi-space-maintenance=${TOKEN}` } });
    expect(withCookie.status).toBe(200);

    const owner = await fetch(`${BASE}/menu`, { headers: { 'x-test-user': 'owner' } });
    expect(owner.status).toBe(200);
    expect(await owner.text()).toContain('Today we bake rye');
  });

  it('answers its calls 503 in words a page shows', async () => {
    const call = await fetch(`${BASE}/_action`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ actionId: 'order', input: {} })
    });

    expect(call.status).toBe(503);
    expect(await call.json()).toEqual({ error: 'Moving the oven', reason: 'maintenance' });
  });

  // Looking is not running: who sees its pages as they are runs nothing of it either, while its data is being changed.
  it('runs no call of its own people nor of the link’s holder', async () => {
    const ask = (headers: Record<string, string>, query = '') =>
      fetch(`${BASE}/_action${query}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
        body: JSON.stringify({ actionId: 'order', input: {} })
      });

    for (const answered of [
      await ask({ 'x-test-user': 'owner' }),
      await ask({}, `?plitzi-maintenance=${TOKEN}`),
      await ask({ cookie: `plitzi-space-maintenance=${TOKEN}` })
    ]) {
      expect(answered.status).toBe(503);
      expect(await answered.json()).toMatchObject({ reason: 'maintenance' });
    }
  });

  it('is the server’s page in a space with no maintenance page of its own', async () => {
    revision = 1;
    try {
      const answered = await fetch(`${BASE}/`);
      const html = await answered.text();

      expect(answered.status).toBe(503);
      expect(html).toContain('Under maintenance');
      expect(html).toContain('Moving the oven');
    } finally {
      revision = 0;
    }
  });

  // For when the server cannot be reached: the page renderer draws the copy a browser and a CDN keep.
  it('answers the copy of its maintenance page and the worker that keeps it, whatever its state', async () => {
    const worker = await fetch(`${BASE}/_plitzi/offline-sw.js`);
    expect(worker.headers.get('content-type')).toContain('application/javascript');
    expect(worker.headers.get('service-worker-allowed')).toBe('/');
    expect(await worker.text()).toContain("const COPY = '/_plitzi/maintenance'");

    const was = maintenance;
    maintenance = undefined;
    try {
      const copy = await fetch(`${BASE}/_plitzi/maintenance`);
      expect(copy.status).toBe(503);
      expect(copy.headers.get('x-plitzi-maintenance')).toBe('space');
      expect(await copy.text()).toContain('Back with fresh bread soon');

      // A page the server drew says the space has one to keep.
      expect(await (await fetch(`${BASE}/menu`)).text()).toContain('"offlineFallback":true');
    } finally {
      maintenance = was;
    }
  });

  it('serves as before once it is over', async () => {
    const was = maintenance;
    maintenance = undefined;
    try {
      const answered = await fetch(`${BASE}/menu`);

      expect(answered.status).toBe(200);
      expect(await answered.text()).toContain('Today we bake rye');

      // Its maintenance page is no page to visit while it is open: its address is an unknown one's, a 404.
      const own = await fetch(`${BASE}/closed`);
      expect(own.status).toBe(404);
      expect(await own.text()).not.toContain('Back with fresh bread soon');
    } finally {
      maintenance = was;
    }
  });
});
