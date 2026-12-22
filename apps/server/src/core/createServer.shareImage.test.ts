import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { unusedPort } from '@plitzi/sdk-kernel/http';
import { DEFAULT_SHARE_IMAGE, EMPTY_SCHEMA } from '@plitzi/sdk-shared/schema';
import { EMPTY_STYLE_SCHEMA } from '@plitzi/sdk-shared/style';

import { createServer } from './createServer';
import { createJsonAdapters } from '../adapters/jsonAdapters';
import { withSpace } from './tests/withSpace';

import type { SSRServer } from '../types';
import type { Schema } from '@plitzi/sdk-shared';

/**
 * A space that names no picture for its shared links is shown by the one its deployment makes of it (`getShareImage`),
 * on its own origin — and a deployment that makes none names none, rather than a picture that is not there.
 */

const schema: Schema = {
  ...EMPTY_SCHEMA.schema,
  settings: { ...EMPTY_SCHEMA.schema.settings, siteName: 'Acme', language: 'en' },
  flat: {
    home: {
      id: 'home',
      attributes: { name: 'Home', slug: '', folder: '', default: true },
      definition: { type: 'page', label: 'Home', rootId: 'home', items: [], styleSelectors: { base: '' } }
    }
  },
  pages: ['home']
};

const PICTURE = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const asked: { spaceId: number; environment: string; revision: number }[] = [];

const serve = async (withPicture: boolean): Promise<{ server: SSRServer; base: string }> => {
  const port = await unusedPort();
  const adapters = createJsonAdapters({ offlineData: { schema, style: EMPTY_STYLE_SCHEMA } });
  const server = createServer({
    port,
    adapters: withPicture
      ? withSpace(adapters, {
          shareImage: space => {
            asked.push(space);

            return Promise.resolve({ data: PICTURE, mimeType: 'image/jpeg', version: 'v1' });
          }
        })
      : adapters
  });
  await server.listen(port, '127.0.0.1');
  const base = `http://127.0.0.1:${String(port)}`;
  await vi.waitFor(async () => {
    expect((await fetch(`${base}/`)).status).toBe(200);
  });

  return { server, base };
};

let made: { server: SSRServer; base: string };
let none: { server: SSRServer; base: string };

beforeAll(async () => {
  made = await serve(true);
  none = await serve(false);
});

afterAll(async () => {
  await made.server.close();
  await none.server.close();
});

describe('the picture a deployment makes for a shared link', () => {
  it('is named by a page and a space that name none, whole, as a large card', async () => {
    const html = await (await fetch(`${made.base}/`)).text();

    expect(html).toContain(
      `<meta property="og:image" content="${made.base}${DEFAULT_SHARE_IMAGE}" data-plitzi-head />`
    );
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image" data-plitzi-head />');
  });

  it('is answered on the page’s own origin, kept an hour, and a 304 for whoever has it', async () => {
    const picture = await fetch(`${made.base}${DEFAULT_SHARE_IMAGE}`);

    expect(picture.status).toBe(200);
    expect(picture.headers.get('content-type')).toBe('image/jpeg');
    expect(picture.headers.get('cache-control')).toContain('max-age=3600');
    expect(new Uint8Array(await picture.arrayBuffer())).toEqual(PICTURE);
    expect(asked.at(-1)).toEqual({ spaceId: 1, environment: 'main', revision: 0 });
    expect((await fetch(`${made.base}${DEFAULT_SHARE_IMAGE}`, { headers: { 'If-None-Match': '"v1"' } })).status).toBe(
      304
    );
  });

  it('is named by nothing where the deployment makes none, and its address is a 404', async () => {
    const html = await (await fetch(`${none.base}/`)).text();

    expect(html).not.toContain('og:image');
    expect((await fetch(`${none.base}${DEFAULT_SHARE_IMAGE}`)).status).toBe(404);
  });
});
