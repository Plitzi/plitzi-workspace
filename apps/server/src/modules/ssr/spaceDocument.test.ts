import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { unusedPort } from '@plitzi/sdk-kernel/http';

import { offlineDataOf } from './tests/offlineData';
import { createJsonAdapters } from '../../adapters/jsonAdapters';
import { createServer } from '../../core/createServer';
import { withSpace } from '../../core/tests/withSpace';

import type { SSRServer } from '../../types';
import type { Schema } from '@plitzi/sdk-shared';

/**
 * The space beside the page, over real HTTP: the page names it and leaves it out of its payload, and the name answers
 * with the space — kept for good, because it is the name of that text and of no other.
 */

const PORT = await unusedPort();
const base = `http://127.0.0.1:${String(PORT)}`;

const offlineData = offlineDataOf();

let server: SSRServer;

const documentPath = (html: string): string | undefined => /const __plitziSpaceUrl = "([^"]+)"/.exec(html)?.[1];

const payloadOf = (html: string): Record<string, unknown> =>
  JSON.parse(/id="plitzi-ssr-data">([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '{}') as Record<string, unknown>;

beforeAll(async () => {
  server = createServer({ port: PORT, devMode: true, adapters: createJsonAdapters({ offlineData }) });
  await server.listen(PORT, '127.0.0.1');

  await vi.waitFor(async () => {
    expect((await fetch(`${base}/`)).status).toBe(200);
  });
});

afterAll(async () => {
  await server.close();
});

describe('modules/ssr/spaceDocument', () => {
  it('names the space in the page, and leaves it out of the payload', async () => {
    const html = await (await fetch(`${base}/`)).text();

    expect(documentPath(html)).toMatch(/^\/_plitzi\/space\/[\w-]+\.json$/);
    expect(payloadOf(html)).not.toHaveProperty('offlineData');
  });

  /**
   * Hydrating needs the space and the SDK, and painting does not: asked as the page is parsed, they shared a phone's
   * network with the stylesheets the first paint waits for, and the page painted half a second later.
   */
  it('is asked, with the SDK, once the page has painted — nothing in the head preloads either', async () => {
    const html = await (await fetch(`${base}/`)).text();
    const head = html.slice(0, html.indexOf('</head>'));
    const painted = html.indexOf('requestAnimationFrame(() => setTimeout(resolve))');

    expect(head).not.toContain('modulepreload');
    expect(head).not.toContain('rel="preload" as="fetch"');
    expect(painted).toBeGreaterThan(head.length);
    expect(html.indexOf('fetch(__plitziSpaceUrl)')).toBeGreaterThan(painted);
    expect(html.indexOf("import('/sdk-assets/plitzi-sdk.js")).toBeGreaterThan(painted);
    // Nothing of the SDK is imported before the wait — a static import is fetched as the script is parsed.
    expect(html.slice(head.length, painted)).not.toMatch(/import\s*\{|import\(/);
  });

  it('answers the name with the space, to be kept for good', async () => {
    const html = await (await fetch(`${base}/`)).text();
    const response = await fetch(`${base}${documentPath(html) ?? ''}`);

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    expect(await response.json()).toEqual(offlineData);
  });

  it('answers a name that is not the space’s with the space as it is, kept by nobody', async () => {
    const response = await fetch(`${base}/_plitzi/space/not-this-one.json`);

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual(offlineData);
  });

  // A host serving many spaces is asked for one by its token: the document must name the same space the page did, or
  // the host's own space answers it and another space's document is hydrated over this page.
  it('names the space with the token the page was asked for it with', async () => {
    const html = await (await fetch(`${base}/?access-token=a.b%2Bc`)).text();
    const path = documentPath(html) ?? '';

    expect(path).toMatch(/^\/_plitzi\/space\/[\w-]+\.json\?access-token=a\.b%2Bc$/);
    expect(await (await fetch(`${base}${path}`)).json()).toEqual(offlineData);
  });

  it('answers no other address under its own', async () => {
    expect((await fetch(`${base}/_plitzi/space/a/b.json`)).status).toBe(404);
  });

  it('says why a space it resolves to has no data: the space was chosen by what the request carries', async () => {
    const port = await unusedPort();
    const lost = createServer({
      port,
      devMode: true,
      adapters: withSpace(createJsonAdapters({ offlineData }), { document: () => Promise.resolve(undefined) })
    });
    await lost.listen(port, '127.0.0.1');
    try {
      const res = await fetch(`http://127.0.0.1:${String(port)}/_plitzi/space/abc.json`);

      expect(res.status).toBe(404);
      expect(((await res.json()) as { error: string }).error).toContain('never the page’s path or query');
    } finally {
      await lost.close();
    }
  });
});

/**
 * The space in parts, asked of a process that did not draw the page — another replica, one restarted: the address names
 * the page its document is, so the answer is that page's document (its shell and its own part), never the whole space.
 * It was the whole: a visitor whose page and document reached two processes downloaded every page — and a page's
 * weight measured 8 KB or 15 KB by which process answered (the visual suite's `auth-done`).
 */
describe('modules/ssr/spaceDocument — a page of a space in parts', () => {
  const page = (id: string, slug: string, words: string): Schema['flat'] => ({
    [id]: {
      id,
      attributes: { slug, folder: '', default: slug === '' },
      definition: { type: 'page', label: id, rootId: id, items: [`${id}-text`], styleSelectors: { base: '' } }
    },
    [`${id}-text`]: {
      id: `${id}-text`,
      attributes: { content: words },
      definition: {
        type: 'text',
        label: 'Text',
        rootId: id,
        parentId: id,
        items: [],
        styleSelectors: { base: '' }
      }
    }
  });
  const twoPages: Schema = {
    flat: { ...page('home', '', 'The home'), ...page('about', 'about', 'About us') },
    pages: ['home', 'about'],
    pageFolders: [],
    components: {},
    definition: { name: 'test', permanentUrl: 'test' },
    variables: [],
    settings: { customCss: '' }
  };

  let parts: SSRServer;
  let partsBase = '';

  beforeAll(async () => {
    const port = await unusedPort();
    partsBase = `http://127.0.0.1:${String(port)}`;
    parts = createServer({
      port,
      devMode: true,
      adapters: createJsonAdapters({ offlineData: offlineDataOf(twoPages) })
    });
    await parts.listen(port, '127.0.0.1');
    await vi.waitFor(async () => {
      expect((await fetch(`${partsBase}/`)).status).toBe(200);
    });
  });

  afterAll(async () => {
    await parts.close();
  });

  it('names the page its document is', async () => {
    const html = await (await fetch(`${partsBase}/about`)).text();

    expect(documentPath(html)).toMatch(/^\/_plitzi\/space\/[\w-]+\.json\?page=about$/);
  });

  it('answers a page’s document it did not publish with that page’s document, not the whole space', async () => {
    const response = await fetch(`${partsBase}/_plitzi/space/published-elsewhere.json?page=about`);
    const { schema } = (await response.json()) as { schema: Schema };

    expect(response.status).toBe(200);
    expect(schema.flat).toHaveProperty('about-text');
    expect(schema.flat).not.toHaveProperty('home-text');
  });
});
