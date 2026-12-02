import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { unusedPort } from '@plitzi/sdk-kernel/http';

import { serveProject } from './serveProject';
import { clearProjectEnv, kept, titled, writeIn, writeProject } from './tests/project';
import { createFileTenants } from '../../adapters/space';

import type { ServedProject } from './serveProject';
import type { FunctionsDefinition } from '@plitzi/sdk-shared/functions';
import type { TenantsContract } from '@plitzi/sdk-shared/tenants';

// What a deployment hands a project's server of its own (`src/config/serverOptions.ts`): its adapters to the backend
// the data lives in — tasks and routes, tenants — the server's, never the space's.

let root: string;
let served: ServedProject | undefined;
let restoreEnv: () => void;

const write = (file: string, text: string): Promise<void> => writeIn(root, file, text);

/** The project's server, once it answers. */
const serve = async (options: Parameters<typeof serveProject>[0]): Promise<ServedProject> => {
  const started = await serveProject(options);
  served = started;
  await vi.waitFor(async () => {
    expect((await fetch(`${started.url}/health`)).status).toBe(200);
  });

  return started;
};

beforeEach(async () => {
  restoreEnv = clearProjectEnv();
  root = await fs.mkdtemp(path.join(os.tmpdir(), 'plitzi-serve-adapters-'));
  // Started where a project's scripts start it: in its root.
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

describe('serveProject — the deployment’s own adapters', { timeout: 30_000 }, () => {
  // A deployment whose tenants live in its own backend hands its directory, store and access over: the file the project
  // would keep them in is not read, whatever it holds.
  it('serves the tenants the project keeps itself, over state/tenants.json', async () => {
    const contract = {
      brand: { primary: { type: 'color', label: 'Main colour', default: '#7c3aed', token: 'primary' } }
    } satisfies TenantsContract;
    const stored = (primary: string) =>
      JSON.stringify({
        next: 2,
        spaces: { '1': { environments: { main: [kept('1', 'acme', 'active', { primary })] } } }
      });
    await write('state/tenants.json', stored('#111111'));
    await write('backend/tenants.json', stored('#0f766e'));
    const space = titled('tenants');
    const running = await serve({
      serverOptions: {
        workers: false,
        tenants: createFileTenants({
          file: path.join(root, 'backend/tenants.json'),
          contract: () => Promise.resolve(contract),
          tenancy: () => ({ addressing: ['path'] })
        })
      },
      space: () => ({
        ...space,
        schema: { ...space.schema, settings: { ...space.schema.settings, tenants: contract } }
      })
    });

    const acme = await fetch(`${running.url}/acme`);
    expect(acme.status).toBe(200);
    expect(await acme.text()).toMatch(/<style data-plitzi-tenant>[^<]*--primary: #0f766e;/);
  });

  // An adapter to the deployment's backend is the server's own code: served beside the space's functions, never theirs.
  it('serves the project’s own native routes beside its functions', async () => {
    const adapter: FunctionsDefinition = {
      routes: { 'GET /backend/ping': () => Response.json({ from: 'the adapter' }) }
    };
    const running = await serve({
      space: () => titled('a'),
      // Routes are served by the actions engine, which a project with actions has.
      actions: [],
      serverOptions: { workers: false, functions: { native: [adapter] } }
    });

    const answer = await fetch(`${running.url}/fn/backend/ping`);
    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({ from: 'the adapter' });
  });
});
