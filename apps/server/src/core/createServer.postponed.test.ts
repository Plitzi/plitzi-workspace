import { createServer as createHttpServer, request } from 'node:http';
import { brotliDecompressSync } from 'node:zlib';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { unusedPort } from '@plitzi/sdk-kernel/http';
import { EMPTY_SCHEMA } from '@plitzi/sdk-shared/schema';
import { EMPTY_STYLE_SCHEMA } from '@plitzi/sdk-shared/style';

import { createServer } from './createServer';
import { createJsonAdapters } from '../adapters/jsonAdapters';

import type { SSRServer } from '../types';
import type { Element, Schema } from '@plitzi/sdk-shared';
import type { Server } from 'node:http';

const PORT = await unusedPort();
const API_PORT = await unusedPort();
const WHOLE_PORT = await unusedPort();
const BASE = `http://127.0.0.1:${PORT}`;
const API = `http://127.0.0.1:${API_PORT}`;

const node = (id: string, type: string, items: string[] = [], rootId = 'menu', parentId?: string): Element => ({
  id,
  attributes: {},
  definition: { type, label: id, rootId, items, styleSelectors: { base: '' }, ...(parentId ? { parentId } : {}) }
});

const schema: Schema = {
  ...EMPTY_SCHEMA.schema,
  flat: {
    menu: {
      ...node('menu', 'page', ['title', 'dishes']),
      attributes: { name: 'Menu', slug: '', folder: '', default: true }
    },
    title: { ...node('title', 'text', [], 'menu', 'menu'), attributes: { content: 'Today’s menu' } },
    dishes: {
      ...node('dishes', 'apiContainer', ['dish'], 'menu', 'menu'),
      attributes: { query: `${API}/dishes` },
      definition: { ...node('dishes', 'apiContainer', ['dish'], 'menu', 'menu').definition, runtime: 'server' }
    },
    dish: { ...node('dish', 'text', [], 'menu', 'dishes'), attributes: { content: 'A dish' } },
    // A provider in another's branch, asking with what the outer one answered.
    venue: {
      ...node('venue', 'page', ['outer']),
      attributes: { name: 'Venue', slug: 'venue', folder: '' }
    },
    outer: {
      ...node('outer', 'apiContainer', ['inner'], 'venue', 'venue'),
      attributes: { query: `${API}/outer` },
      definition: { ...node('outer', 'apiContainer', ['inner'], 'venue', 'venue').definition, runtime: 'server' }
    },
    inner: {
      ...node('inner', 'apiContainer', ['seat'], 'venue', 'outer'),
      attributes: { query: `${API}/inner` },
      definition: {
        ...node('inner', 'apiContainer', ['seat'], 'venue', 'outer').definition,
        runtime: 'server',
        bindings: { attributes: [{ id: 'b0', to: 'input.id', source: 'apiContainer_outer.id' }] }
      }
    },
    seat: {
      ...node('seat', 'text', [], 'venue', 'inner'),
      definition: {
        ...node('seat', 'text', [], 'venue', 'inner').definition,
        bindings: { attributes: [{ id: 'b1', to: 'content', source: 'apiContainer_inner.data.served' }] }
      }
    }
  },
  pages: ['menu', 'venue'],
  rsc: { enabled: true }
};

let api: Server;
let server: SSRServer;
let asked = 0;

beforeAll(async () => {
  api = createHttpServer((req, res) => {
    asked++;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify(
        req.url === '/outer'
          ? { id: 'o7' }
          : { served: req.url?.startsWith('/inner') ? `seat-${req.url}-${String(asked)}` : `serving-${String(asked)}` }
      )
    );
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

const visit = async () => {
  const response = await fetch(`${BASE}/`);

  return { html: await response.text(), cache: response.headers.get('x-cache') };
};

/** What comes before the provider's branch: the kept shell, whatever a visit draws in it. */
const shellOf = (html: string): string => html.slice(0, html.indexOf('data-plitzi-el="dish"'));

/**
 * A page waiting for a provider was kept seconds at most, its answer in it — or the cache's whole TTL, minutes of old
 * data. Kept as a shell without the provider, it is kept the whole TTL, and each visit draws only the provider's branch
 * with what it answers then (React's partial prerender: `postponed.tsx`).
 */
describe('a page whose server provider is drawn on each visit', () => {
  it('is kept as a shell, and each visit draws the provider’s branch with what it answers then', async () => {
    const first = await visit();
    const askedFirst = asked;
    const second = await visit();

    expect([first.cache, second.cache]).toEqual(['MISS', 'HIT']);
    expect(asked).toBe(askedFirst + 1);
    expect(first.html).toContain(`"served":"serving-${String(askedFirst)}"`);
    expect(second.html).toContain(`"served":"serving-${String(asked)}"`);
    expect(second.html).not.toContain(`"served":"serving-${String(askedFirst)}"`);
    // The branch, drawn by this visit and put where the shell left room for it — never streamed after the page for a
    // script to move: the page's own scripts hydrated first, and the moved copy was left beside the one they drew.
    expect(second.html).toContain(
      'Today’s menu</span><span class="plitzi-component__text plitzi__text" data-plitzi-el="dish">A dish</span>'
    );
    // No boundary reaches the browser: it hydrated the provider's content after the rest of the page.
    expect(second.html).not.toContain('<!--$');
    expect(second.html).not.toContain('<template id="B:');
    expect(second.html).not.toContain('<div hidden id="S:');
    expect(second.html).not.toContain('$RC(');
    expect(shellOf(second.html)).toBe(shellOf(first.html));
  });

  // A burst of visits asked the providers once each: what a visit drew is reused for `cache.dataTtlMs` (15 s here).
  it('reuses what a visit drew for the seconds the data is kept, asking the provider no more meanwhile', async () => {
    const drawn = await visit();
    const askedThen = asked;
    const again = await visit();

    expect(again.cache).toBe('HIT');
    expect(asked).toBe(askedThen);
    expect(again.html).toBe(drawn.html);
  });

  it('keeps no answer in the shell: its payload says the provider was drawn apart', async () => {
    const { html } = await visit();
    const payload = html.slice(
      html.indexOf('id="plitzi-ssr-data"'),
      html.indexOf('</script>', html.indexOf('id="plitzi-ssr-data"'))
    );

    expect(payload).toContain('"$postponed":true');
    expect(payload).not.toContain('serving-');
    expect(shellOf(html)).not.toContain('serving-');
  });

  // A script the page runs without the nonce its policy names is refused: React's own included.
  it('names the page’s nonce on every script it runs', async () => {
    const { html } = await visit();
    const unnamed = [...html.matchAll(/<script(?![^>]*\bnonce=)([^>]*)>/g)]
      .map(match => match[1])
      .filter(
        attributes => !/type="application\/(ld\+)?json"/.test(attributes) && !/type="importmap"/.test(attributes)
      );

    expect(unnamed).toEqual([]);
  });

  // A browser asks for brotli: the page drawn just now was sent as the kept shell's compressed form — the shell alone,
  // no branch, no answers, no tail — and never hydrated.
  it('is sent whole on the visit that draws it, in the encoding a browser asks for', async () => {
    const body = await new Promise<string>((resolve, reject) => {
      const asking = request(`${BASE}/?drawn=now`, { headers: { 'accept-encoding': 'br' } }, response => {
        const chunks: Buffer[] = [];
        response.on('data', (chunk: Buffer) => chunks.push(chunk));
        response.on('end', () => {
          expect(response.headers['x-cache']).toBe('MISS');
          resolve(brotliDecompressSync(Buffer.concat(chunks)).toString('utf-8'));
        });
      });
      asking.on('error', reject);
      asking.end();
    });

    expect(body).toContain('data-plitzi-el="dish"');
    expect(body).toContain('id="plitzi-rsc-answers"');
    expect(body).toContain('</html>');
  });

  // A provider in another's branch, asking with what the outer one answered: both left out of the shell, both drawn on
  // each visit — the page the same as one drawn whole by a server that keeps no shell.
  it('draws a provider inside another as a server drawing the page whole does', async () => {
    const whole = createServer({
      port: WHOLE_PORT,
      adapters: createJsonAdapters({
        offlineData: { schema, style: EMPTY_STYLE_SCHEMA },
        deployment: { spaceId: 1, environment: 'production', revision: 1 }
      }),
      outbound: { privateOrigins: [API] },
      cache: { postponeData: false }
    });
    await whole.listen(WHOLE_PORT, '127.0.0.1');
    try {
      const drawnHere = await (await fetch(`${BASE}/venue`)).text();
      const drawnWhole = await (await fetch(`http://127.0.0.1:${String(WHOLE_PORT)}/venue`)).text();
      const body = (html: string) =>
        html
          .slice(
            html.indexOf('data-plitzi-el="venue"'),
            html.indexOf('<script', html.indexOf('data-plitzi-el="venue"'))
          )
          // Where the page ends: the answers travel inside the root, read and removed before it hydrates.
          .replace(/(<\/div>|\s)+$/, '')
          .replace(/-\d+/g, '-N');

      expect(drawnHere).not.toContain('<template id="B:');
      expect((drawnHere.match(/data-plitzi-el="seat"/g) ?? []).length).toBe(1);
      expect(body(drawnHere)).toContain('seat-/inner');
      expect(body(drawnHere)).toBe(body(drawnWhole));

      const answers = JSON.parse(
        drawnHere.slice(
          drawnHere.indexOf('>', drawnHere.indexOf('id="plitzi-rsc-answers"')) + 1,
          drawnHere.indexOf('</script>', drawnHere.indexOf('id="plitzi-rsc-answers"'))
        )
      ) as Record<string, { data?: Record<string, unknown> } | null>;

      expect(answers.outer?.data).toEqual({ id: 'o7' });
      expect(String(answers.inner?.data?.served)).toMatch(/^seat-\/inner/);
    } finally {
      await whole.close();
    }
  });
});
