import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { unusedPort } from '@plitzi/sdk-kernel/http';

import { createServer } from './createServer';
import { createJsonAdapters } from '../adapters/jsonAdapters';
import { offlineDataOf } from '../modules/ssr/tests/offlineData';

import type { SSRServer } from '../types';

/**
 * A page server's options, grouped by what they are about: what keeps a page safe (`security`), what is kept of it
 * (`cache`), and the plugins it builds (`plugins`). Each group works as its options did, and an option said the old
 * way is refused at start, naming where it goes now.
 */

const PORT = await unusedPort();
const BASE = `http://127.0.0.1:${String(PORT)}`;

const adapters = createJsonAdapters({ offlineData: offlineDataOf() });

let server: SSRServer;

beforeAll(async () => {
  server = createServer({
    port: PORT,
    devMode: true,
    adapters,
    security: { frameOptions: 'SAMEORIGIN', crossOriginOpenerPolicy: 'same-origin-allow-popups' },
    cache: { ttlMs: 0 },
    plugins: { sources: {}, ttlMs: 60_000 }
  });
  await server.listen(PORT, '127.0.0.1');
  await vi.waitFor(async () => {
    expect((await fetch(`${BASE}/`)).status).toBe(200);
  });
});

afterAll(async () => {
  await server.close();
});

describe('a page server’s options, grouped', () => {
  it('frames and isolates its pages as security says', async () => {
    const page = await fetch(`${BASE}/`);

    expect(page.headers.get('x-frame-options')).toBe('SAMEORIGIN');
    expect(page.headers.get('content-security-policy')).toContain("frame-ancestors 'self'");
    expect(page.headers.get('cross-origin-opener-policy')).toBe('same-origin-allow-popups');
  });

  it('keeps no page when cache.ttlMs is 0', async () => {
    expect((await fetch(`${BASE}/`)).headers.get('x-cache')).not.toBe('HIT');
    expect((await fetch(`${BASE}/`)).headers.get('x-cache')).not.toBe('HIT');
  });
});

describe('an option said the old way', () => {
  const start = (options: Record<string, unknown>) => () => createServer({ port: PORT + 1, adapters, ...options });

  it('is refused at start, naming its group', () => {
    expect(start({ frameOptions: 'DENY', hsts: false })).toThrow(
      'createServer does not take frameOptions, hsts: frameOptions is security.frameOptions, hsts is security.hsts.'
    );
    expect(start({ cacheTtlMs: 0 })).toThrow('cacheTtlMs is cache.ttlMs');
    expect(start({ pluginsCacheDir: 'tmp/x', autoLoadSchemaPlugins: false })).toThrow(
      'pluginsCacheDir is plugins.cacheDir, autoLoadSchemaPlugins is plugins.autoLoad'
    );
  });

  it('is refused at start when security names a header something else sets, or a source no policy takes', () => {
    expect(start({ security: { headers: { 'Strict-Transport-Security': 'max-age=0' } } })).toThrow(
      'security is refused: Strict-Transport-Security is not set here: it is set by the domain’s https setting (hsts)'
    );
    expect(start({ security: { contentSecurity: { 'script-src': ["'none'"] } } })).toThrow(
      "script-src: 'none' would stop the page's own scripts"
    );
  });

  it('is refused at start when the page policy’s mode is given by its old name', () => {
    expect(start({ security: { scriptPolicy: 'enforce' } })).toThrow(
      'security.scriptPolicy is security.cspMode: the mode of the whole Content-Security-Policy'
    );
  });

  it('is refused at start when the plugins are given as the group itself', () => {
    expect(start({ plugins: { counter: { path: 'plugins/counter' } } })).toThrow(
      'plugins is { sources, cacheDir, ttlMs, autoLoad }: counter is not one of them — the plugins it builds are plugins.sources'
    );
  });
});
