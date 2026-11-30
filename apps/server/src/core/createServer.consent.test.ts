import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { unusedPort } from '@plitzi/sdk-kernel/http';
import { EMPTY_SCHEMA } from '@plitzi/sdk-shared/schema';
import { EMPTY_STYLE_SCHEMA } from '@plitzi/sdk-shared/style';

import { createServer } from './createServer';
import { createJsonAdapters } from '../adapters/jsonAdapters';

import type { SSRServer } from '../types';
import type { Element, Schema } from '@plitzi/sdk-shared';

/**
 * The cookie banner is drawn by the server only while the visitor decided nothing — from the cookie the `cookieConsent`
 * element keeps the answer in — and a page drawn for one answer is never served for another. Read by the render and
 * forgotten on the way to the SDK, the banner was drawn for everybody and taken away as the page hydrated.
 */

const element = (id: string, type: string, attributes: Record<string, unknown>, items: string[] = []): Element => ({
  id,
  attributes,
  definition: { type, label: id, rootId: 'home', parentId: 'home', items, styleSelectors: { base: '' } }
});

const schema: Schema = {
  ...EMPTY_SCHEMA.schema,
  settings: { ...EMPTY_SCHEMA.schema.settings, siteName: 'Acme', language: 'en' },
  flat: {
    home: {
      id: 'home',
      attributes: { name: 'Home', slug: '', folder: '', default: true },
      definition: { type: 'page', label: 'Home', rootId: 'home', items: ['cookies'], styleSelectors: { base: '' } }
    },
    cookies: element('cookies', 'cookieConsent', { categories: ['analytics'] }, ['cookies-text']),
    'cookies-text': {
      ...element('cookies-text', 'paragraph', { content: 'We use cookies.' }),
      definition: { ...element('cookies-text', 'paragraph', {}).definition, parentId: 'cookies' }
    }
  },
  pages: ['home']
};

let server: SSRServer;
let base: string;

beforeAll(async () => {
  const port = await unusedPort();
  server = createServer({ port, adapters: createJsonAdapters({ offlineData: { schema, style: EMPTY_STYLE_SCHEMA } }) });
  await server.listen(port, '127.0.0.1');
  base = `http://127.0.0.1:${String(port)}`;
  await vi.waitFor(async () => {
    expect((await fetch(`${base}/`)).status).toBe(200);
  });
});

afterAll(async () => {
  await server.close();
});

const page = async (cookie?: string): Promise<string> =>
  (await fetch(`${base}/`, cookie ? { headers: { cookie } } : {})).text();

describe('the cookie banner, as the server draws it', () => {
  it('asks a visitor who decided nothing, and keeps out of the page of one who did', async () => {
    expect(await page()).toContain('We use cookies.');

    // The page server's own name, for a page that carries no web key (`ssrConsentCookieName`) and a host with a port.
    const name = `plitzi_0_consent_${new URL(base).port}`;
    const decided = await page(`${name}=1.n.1795999587.`);

    expect(decided).not.toContain('We use cookies.');
    expect(decided).toContain('"consent":{"choice":"necessary","granted":[],"at":1795999587}');
    // The page drawn for the first visitor was kept: the second was never handed it.
    expect(await page()).toContain('We use cookies.');
  });
});
