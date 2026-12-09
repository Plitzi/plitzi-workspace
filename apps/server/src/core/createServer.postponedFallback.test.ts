import { createServer as createHttpServer } from 'node:http';

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { unusedPort } from '@plitzi/sdk-kernel/http';
import { serverLog } from '@plitzi/sdk-kernel/log';
import { EMPTY_SCHEMA } from '@plitzi/sdk-shared/schema';
import { EMPTY_STYLE_SCHEMA } from '@plitzi/sdk-shared/style';

import { createServer } from './createServer';
import { createJsonAdapters } from '../adapters/jsonAdapters';

import type { SSRServer } from '../types';
import type { Element, Schema } from '@plitzi/sdk-shared';
import type { Server } from 'node:http';

// What React draws that the splice does not read: here, everything.
vi.mock('../modules/ssr/postponed', async importOriginal => ({
  ...(await importOriginal<typeof import('../modules/ssr/postponed')>()),
  spliceBranches: () => undefined
}));

const PORT = await unusedPort();
const API_PORT = await unusedPort();
const API = `http://127.0.0.1:${String(API_PORT)}`;

const node = (id: string, type: string, items: string[] = [], parentId?: string): Element => ({
  id,
  attributes: {},
  definition: {
    type,
    label: id,
    rootId: 'menu',
    items,
    styleSelectors: { base: '' },
    ...(parentId ? { parentId } : {})
  }
});

const schema: Schema = {
  ...EMPTY_SCHEMA.schema,
  flat: {
    menu: { ...node('menu', 'page', ['dishes']), attributes: { name: 'Menu', slug: '', folder: '', default: true } },
    dishes: {
      ...node('dishes', 'apiContainer', ['dish'], 'menu'),
      attributes: { query: `${API}/dishes` },
      definition: { ...node('dishes', 'apiContainer', ['dish'], 'menu').definition, runtime: 'server' }
    },
    dish: { ...node('dish', 'text', [], 'dishes'), attributes: { content: 'A dish' } }
  },
  pages: ['menu'],
  rsc: { enabled: true }
};

let api: Server;
let server: SSRServer;

beforeAll(async () => {
  api = createHttpServer((_req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ served: 'fresh' }));
  });
  await new Promise<void>(resolve => api.listen(API_PORT, '127.0.0.1', resolve));
  server = createServer({
    port: PORT,
    adapters: createJsonAdapters({
      offlineData: { schema, style: EMPTY_STYLE_SCHEMA },
      deployment: { spaceId: 1, environment: 'production', revision: 1 }
    }),
    outbound: { privateOrigins: [API] }
  });
  await server.listen(PORT, '127.0.0.1');
});

afterAll(async () => {
  await server.close();
  await new Promise(resolve => api.close(resolve));
});

// Given up on, a shell went out as the page drawn whole with the shell's payload — its providers marked drawn apart,
// with no answer beside it: the browser drew them empty, and hydration did not match (Pizarra's gallery).
describe('a page whose providers cannot be put in its shell', () => {
  it('is drawn whole, its payload carrying their answers, and says why', async () => {
    const warned = vi.spyOn(serverLog, 'warn');
    const html = await (await fetch(`http://127.0.0.1:${String(PORT)}/`)).text();
    const at = html.indexOf('id="plitzi-ssr-data"');
    const payload = html.slice(at, html.indexOf('</script>', at));

    expect(payload).not.toContain('$postponed');
    expect(payload).toContain('"served":"fresh"');
    expect(html).not.toContain('id="plitzi-rsc-answers"');
    expect(html).toContain('data-plitzi-el="dish"');
    expect(warned).toHaveBeenCalledWith('SSR cache', expect.stringContaining('could not be put in its shell'));
  });
});
