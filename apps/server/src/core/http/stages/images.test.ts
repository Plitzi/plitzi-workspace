import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { unusedPort } from '@plitzi/sdk-kernel/http';

import { imagesPathOf } from './images';
import { createJsonAdapters } from '../../../adapters/jsonAdapters';
import { offlineDataOf } from '../../../modules/ssr/tests/offlineData';
import { createServer } from '../../createServer';

import type { SSRServer } from '../../../types';

/**
 * `/_plitzi/img` over real HTTP, through the pipeline a deployment gets: mounted only where `images` is configured,
 * and refusing — before anything is fetched — what it must not fetch. What it does with a picture it may fetch is
 * `modules/images`'s, tested there with no network.
 */

const PORT = await unusedPort();
const BARE_PORT = await unusedPort();
const base = (port: number) => `http://127.0.0.1:${String(port)}`;

const offlineData = offlineDataOf();

const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), 'plitzi-image-stage-'));

let server: SSRServer;
let bare: SSRServer;

const image = (query: string, port = PORT, init?: RequestInit) => fetch(`${base(port)}/_plitzi/img?${query}`, init);

beforeAll(async () => {
  server = createServer({
    port: PORT,
    devMode: true,
    images: { domains: ['images.example.com'], cacheDir },
    adapters: createJsonAdapters({ offlineData })
  });
  // Another service resizes for this one: it publishes the address and answers none of it itself.
  bare = createServer({
    port: BARE_PORT,
    devMode: true,
    images: { domains: ['images.example.com'], endpoint: 'https://img.test/img.webp' },
    adapters: createJsonAdapters({ offlineData })
  });
  await server.listen(PORT, '127.0.0.1');
  await bare.listen(BARE_PORT, '127.0.0.1');

  await vi.waitFor(async () => {
    expect((await image('w=1')).status).toBe(400);
  });
});

afterAll(async () => {
  await server.close();
  await bare.close();
  fs.rmSync(cacheDir, { recursive: true, force: true });
});

describe('core/http/stages/images', () => {
  it('is published where the deployment configured it, and answers only when no other service resizes', async () => {
    expect(imagesPathOf({ images: { domains: ['images.example.com'] } })).toBe('/_plitzi/img');
    expect(imagesPathOf({ images: { domains: [] } })).toBeUndefined();
    expect(imagesPathOf({ images: { domains: ['images.example.com'], endpoint: 'https://img.test/img.webp' } })).toBe(
      'https://img.test/img.webp'
    );
    expect(imagesPathOf({})).toBeUndefined();
    expect(
      (await image('url=https%3A%2F%2Fimages.example.com%2Fa.jpg&w=640', BARE_PORT)).headers.get('content-type')
    ).toContain('text/html');
  });

  it('refuses a host it was not given, a width it does not make and a write, fetching nothing', async () => {
    const outbound = vi.spyOn(globalThis, 'fetch');
    const foreign = await image('url=https%3A%2F%2Fevil.test%2Fa.jpg&w=640');
    const width = await image('url=https%3A%2F%2Fimages.example.com%2Fa.jpg&w=641');
    const post = await image('url=x&w=640', PORT, { method: 'POST' });

    expect([foreign.status, width.status, post.status]).toEqual([403, 400, 405]);
    expect(await width.text()).toContain('320, 480, 640');
    // The three requests above are this test's own; the server made none of its own.
    expect(outbound).toHaveBeenCalledTimes(3);
    outbound.mockRestore();
  });
});
