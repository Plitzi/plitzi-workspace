import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { unusedPort } from '@plitzi/sdk-kernel/http';
import { EMPTY_SCHEMA } from '@plitzi/sdk-shared/schema';
import { EMPTY_STYLE_SCHEMA } from '@plitzi/sdk-shared/style';

import { createServer } from './createServer';
import { createJsonAdapters } from '../adapters/jsonAdapters';
import { withSpace } from './tests/withSpace';
import { createSpaceAdapters } from '../adapters/space';

import type { TenantDirectory, TenantRecord } from '../adapters/space';
import type { SSRServer } from '../types';
import type { Element, Schema } from '@plitzi/sdk-shared';

/**
 * One space, many tenants: each tenant's pages are the space's pages drawn with its brand — its tokens
 * over the space's, its icon and name in the head — at its own address, and the page knows where it was asked for.
 */

const PORT = await unusedPort();
const BASE = `http://127.0.0.1:${PORT}`;

const node = (id: string, type: string, rootId: string, items: string[] = [], parentId?: string): Element => ({
  id,
  attributes: {},
  definition: { type, label: id, rootId, items, styleSelectors: { base: '' }, ...(parentId ? { parentId } : {}) }
});

const schema: Schema = {
  ...EMPTY_SCHEMA.schema,
  settings: {
    ...EMPTY_SCHEMA.schema.settings,
    siteName: 'The product',
    favicon: '/favicon.svg',
    tenants: {
      brand: {
        name: { type: 'text', label: 'Name', default: 'Untitled', head: 'title' },
        logo: { type: 'image', label: 'Logo', default: '/assets/logo.svg', head: 'icon' },
        primary: { type: 'color', label: 'Main colour', default: '#7c3aed', token: 'primary', scale: true }
      }
    }
  },
  flat: {
    home: {
      ...node('home', 'page', 'home', ['hello']),
      attributes: { name: 'Home', slug: '', folder: '', default: true }
    },
    hello: { ...node('hello', 'text', 'home', [], 'home'), attributes: { content: 'The product' } },
    orders: { ...node('orders', 'page', 'orders'), attributes: { name: 'Orders', slug: 'orders', folder: '' } },
    manage: {
      ...node('manage', 'page', 'manage'),
      attributes: { name: 'Manage', slug: 'manage', folder: '', tenant: 'required' }
    },
    join: { ...node('join', 'page', 'join'), attributes: { name: 'Join', slug: 'join', folder: '', tenant: 'none' } }
  },
  pages: ['home', 'orders', 'manage', 'join']
};

const tenants: TenantRecord[] = [
  {
    id: '1',
    slug: 'acme',
    name: 'Acme',
    status: 'active',
    brand: { name: 'Acme Store', logo: '/t/acme.png', primary: '#0f766e' },
    version: '3'
  },
  { id: '2', slug: 'globex', name: 'Globex', status: 'active', brand: {}, version: '1' }
];

const directory: TenantDirectory = {
  tenancyOf: () => Promise.resolve({ addressing: ['path'] }),
  find: (_spaceId, slug) => Promise.resolve(tenants.find(tenant => tenant.slug === slug))
};

let server: SSRServer;
let publicDir: string;

beforeAll(async () => {
  publicDir = mkdtempSync(path.join(tmpdir(), 'plitzi-tenants-'));
  writeFileSync(path.join(publicDir, 'hours.json'), JSON.stringify({ opens: '09:00' }));
  const spaces = createSpaceAdapters({ resolvers: [() => Promise.resolve({ spaceId: 1 })] });
  server = createServer({
    port: PORT,
    adapters: {
      ...withSpace(createJsonAdapters({ offlineData: { schema, style: EMPTY_STYLE_SCHEMA } }), {
        resolve: spaces.resolve
      }),
      tenants: { directory }
    },
    publicDir
  });
  await server.listen(PORT, '127.0.0.1');
  await vi.waitFor(async () => {
    expect((await fetch(`${BASE}/`)).status).toBe(200);
  });
});

afterAll(async () => {
  await server.close();
  rmSync(publicDir, { recursive: true, force: true });
});

/** The server's payload the page hydrates with, as the document carries it. */
const serverOf = (html: string): Record<string, unknown> => {
  const tenant =
    /"tenant":(\{"id":"[^"]*","slug":"[^"]*","name":"[^"]*","brand":\{[^}]*\}(?:,"plan":"[^"]*")?,"features":\[[^\]]*\]\})/.exec(
      html
    )?.[1];
  const basePath = /"basePath":"([^"]*)"/.exec(html)?.[1];

  return { tenant: tenant ? (JSON.parse(tenant) as unknown) : undefined, basePath };
};

describe('a page that says where it is served', () => {
  it("is a tenant's only under one, and the product's only at the space's own address — a 404 elsewhere", async () => {
    expect((await fetch(`${BASE}/acme/manage`)).status).toBe(200);
    expect((await fetch(`${BASE}/manage`)).status).toBe(404);
    expect((await fetch(`${BASE}/join`)).status).toBe(200);
    expect((await fetch(`${BASE}/acme/join`)).status).toBe(404);
    // One that says nothing is served at both.
    expect((await fetch(`${BASE}/orders`)).status).toBe(200);
    expect((await fetch(`${BASE}/acme/orders`)).status).toBe(200);
  });
});

describe("a tenant's pages", () => {
  it('carry its tokens over the space’s, and its icon and name in the head', async () => {
    const html = await (await fetch(`${BASE}/acme/orders`)).text();

    expect(html).toMatch(/<style data-plitzi-tenant>[^<]*--primary: #0f766e;/);
    expect(html).toContain('--primary-foreground: #ffffff;');
    expect(html).toContain('<link rel="icon" href="/t/acme.png"');
    expect(html).toContain('<meta property="og:site_name" content="Acme Store" data-plitzi-head />');
    expect(html).toContain(`<link rel="canonical" href="${BASE}/acme/orders" data-plitzi-head />`);
  });

  it('know which tenant they were asked for, and the path their router is under', async () => {
    const answer = await fetch(`${BASE}/acme`);
    // The page at the tenant's own root: its home, found — not the 404 of a router reading the whole path.
    expect(answer.status).toBe(200);
    expect((await fetch(`${BASE}/acme/orders`)).status).toBe(200);
    const html = await answer.text();

    expect(html).toContain('<meta name="plitzi-tenant-base" content="/acme" />');
    expect(serverOf(html)).toEqual({
      tenant: {
        id: '1',
        slug: 'acme',
        name: 'Acme',
        brand: expect.objectContaining({ name: 'Acme Store' }) as unknown,
        // A contract that sells no plans: none, and nothing its pages hold back.
        features: []
      },
      basePath: '/acme'
    });
  });

  it('fetch the space under the tenant’s path, so what the visitor may see of it is the tenant’s to say', async () => {
    const html = await (await fetch(`${BASE}/acme/orders`)).text();
    const asked = /__plitziSpaceUrl = "([^"]+)"/.exec(html)?.[1];

    // From the host's root, the document was split for nobody's tenant: a tenant's owner was withheld their page.
    expect(asked).toMatch(/^\/acme\/_plitzi\/space\//);
    expect((await fetch(`${BASE}${String(asked)}`)).status).toBe(200);
  });

  it("are drawn with the contract's defaults where a tenant has set nothing", async () => {
    const html = await (await fetch(`${BASE}/globex`)).text();

    expect(html).toContain('--primary: #7c3aed;');
    expect(html).toContain('<meta property="og:site_name" content="Untitled" data-plitzi-head />');
  });

  it("leave the space's own pages as they are", async () => {
    const html = await (await fetch(`${BASE}/orders`)).text();

    expect(html).not.toContain('data-plitzi-tenant');
    expect(html).toContain('<meta property="og:site_name" content="The product" data-plitzi-head />');
    expect(serverOf(html)).toEqual({ tenant: undefined, basePath: '/' });
  });

  it('are kept apart in the cache: one path, two tenants, two pages', async () => {
    const first = await (await fetch(`${BASE}/acme/orders`)).text();
    const second = await (await fetch(`${BASE}/globex/orders`)).text();

    expect(first).toContain('--primary: #0f766e;');
    expect(second).toContain('--primary: #7c3aed;');
  });

  // What the page asks its host for goes under its tenant's path, and a file of the space is that file.
  it("serve the space's files under the tenant's path", async () => {
    const file = await fetch(`${BASE}/acme/hours.json`);

    expect(file.status).toBe(200);
    expect(await file.json()).toEqual({ opens: '09:00' });
  });

  it('are a 404 for a tenant that does not exist only where its slug names no page', async () => {
    expect((await fetch(`${BASE}/nobody/orders`)).status).toBe(404);
  });
});
