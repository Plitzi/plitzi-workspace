import { createHmac } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { unusedPort } from '@plitzi/sdk-kernel/http';

import { serveProject } from './serveProject';
import { clearProjectEnv, titled, writeProject } from './tests/project';

import type { ServedProject } from './serveProject';

/**
 * A project's space as production serves it (`start:prod`): what `dist/` holds is a release, not a draft being
 * written — so its pages are kept as a published environment's are, apart from development's (`main`): its kv, its jobs
 * and its tenants too. Served as `main`, nothing was ever kept, and every visit drew the page and asked every source
 * again.
 */

let root: string;
let served: ServedProject | undefined;
let restoreEnv: () => void;

const serve = async (options: Parameters<typeof serveProject>[0]): Promise<ServedProject> => {
  const started = await serveProject(options);
  served = started;
  await vi.waitFor(async () => {
    expect((await fetch(`${started.url}/health`)).status).toBe(200);
  });

  return started;
};

/** A visit to the home: what the cache said of it, and the environment the page was drawn for. */
const visit = async (url: string) => {
  const page = await fetch(`${url}/`);
  const html = await page.text();

  return { cache: page.headers.get('x-cache'), environment: /"environment":"([a-z]+)"/.exec(html)?.[1] };
};

beforeEach(async () => {
  restoreEnv = clearProjectEnv();
  root = await fs.mkdtemp(path.join(os.tmpdir(), 'plitzi-serve-production-'));
  vi.spyOn(process, 'cwd').mockReturnValue(root);
  await writeProject(root);
  process.env.PORT = String(await unusedPort());
});

afterEach(async () => {
  await served?.close();
  served = undefined;
  vi.restoreAllMocks();
  restoreEnv();
  await fs.rm(root, { recursive: true, force: true });
});

describe('serveProject — its space in production', { timeout: 30_000 }, () => {
  it('serves it as production, its pages kept, and says so as it starts', async () => {
    process.env.NODE_ENV = 'production';
    const said = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const running = await serve({ space: () => titled('released'), serverOptions: { workers: false } });

    expect(await visit(running.url)).toEqual({ cache: 'MISS', environment: 'production' });
    expect((await visit(running.url)).cache).toBe('HIT');
    expect(said.mock.calls.flat().join('\n')).toContain('production');
  });

  it('serves the draft while developing, drawn on every visit', async () => {
    const running = await serve({ space: () => titled('being written') });

    expect((await visit(running.url)).environment).toBe('main');
    expect((await visit(running.url)).cache).not.toBe('HIT');
  });

  it('serves the environment PLITZI_ENVIRONMENT names, and refuses one there is not', async () => {
    process.env.NODE_ENV = 'production';
    process.env.PLITZI_ENVIRONMENT = 'staging';
    const running = await serve({ space: () => titled('staged'), serverOptions: { workers: false } });

    expect((await visit(running.url)).environment).toBe('staging');
    await running.close();
    served = undefined;

    process.env.PLITZI_ENVIRONMENT = 'live';
    await expect(serveProject({ space: () => titled('nowhere') })).rejects.toThrow(/PLITZI_ENVIRONMENT is "live"/);
  });

  it('drops its kept pages when the backend says its data changed (`cache.events`)', async () => {
    process.env.NODE_ENV = 'production';
    const secret = 'the-secret-this-project-shares-with-its-backend';
    const running = await serve({
      space: () => titled('released'),
      serverOptions: { workers: false, cache: { events: { secret } } }
    });
    await visit(running.url);
    expect((await visit(running.url)).cache).toBe('HIT');

    const body = JSON.stringify({ type: 'pages.changed' });
    const told = await fetch(`${running.url}/_plitzi/cache/events`, {
      method: 'POST',
      headers: { 'x-plitzi-signature': createHmac('sha256', secret).update(body).digest('hex') },
      body
    });

    expect(told.status).toBe(200);
    expect((await visit(running.url)).cache).toBe('MISS');
  });
});
