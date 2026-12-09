import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { unusedPort } from '@plitzi/sdk-kernel/http';
import { EMPTY_SCHEMA } from '@plitzi/sdk-shared/schema';
import { EMPTY_STYLE_SCHEMA } from '@plitzi/sdk-shared/style';

import { createServer } from './createServer';
import { createJsonAdapters } from '../adapters/jsonAdapters';

import type { SSRServer } from '../types';
import type { Element, Schema, SpaceMaintenance, SSRUser } from '@plitzi/sdk-shared';

/**
 * A space's environment under maintenance: its visitors and its own people are drawn its maintenance page — the one
 * marked, designed like any other — at whatever address, with a 503 nothing keeps; every call is answered 503 in words
 * — nothing of it runs; and a space with no maintenance page gets the server's.
 */

const PORT = await unusedPort();
const BASE = `http://127.0.0.1:${PORT}`;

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
          })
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
    message: 'Moving the oven'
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
      // The browser is told it is under maintenance, in its owner's words.
      expect(html).toContain('Moving the oven');
    }
  });

  // A page that runs nothing would draw them empty: its own people are drawn the maintenance page too, and nothing passes.
  it('draws its own people its maintenance page too, and lets nobody through by a link', async () => {
    const owner = await fetch(`${BASE}/menu`, { headers: { 'x-test-user': 'owner' } });
    expect(owner.status).toBe(503);
    expect(await owner.text()).toContain('Back with fresh bread soon');

    const linked = await fetch(`${BASE}/menu?plitzi-maintenance=anything`);
    expect(linked.status).toBe(503);
    expect(linked.headers.get('set-cookie')).toBeNull();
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

  it('runs no call of its own people either', async () => {
    const answered = await fetch(`${BASE}/_action`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-test-user': 'owner' },
      body: JSON.stringify({ actionId: 'order', input: {} })
    });

    expect(answered.status).toBe(503);
    expect(await answered.json()).toMatchObject({ reason: 'maintenance' });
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
    expect(await worker.text()).toContain("['/_plitzi/maintenance', 'x-plitzi-maintenance']");

    // Under maintenance: the live page, kept by nobody.
    const live = await fetch(`${BASE}/_plitzi/maintenance`);
    expect(live.status).toBe(503);
    expect(live.headers.get('cache-control')).toMatch(/^no-store/);
    expect(live.headers.get('x-plitzi-maintenance')).toBe('space');

    const was = maintenance;
    maintenance = undefined;
    try {
      // Open: the copy a CDN keeps — 200, for ten minutes and a month past them while the server answers nothing.
      const copy = await fetch(`${BASE}/_plitzi/maintenance`);
      expect(copy.status).toBe(200);
      expect(copy.headers.get('cache-control')).toMatch(/^public, max-age=0, s-maxage=600, stale-if-error=2592000/);
      expect(copy.headers.get('x-plitzi-maintenance')).toBe('copy');
      expect(copy.headers.get('x-robots-tag')).toBe('noindex, nofollow');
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
