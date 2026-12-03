import { afterEach, describe, expect, it, vi } from 'vitest';

import { createMemoryKv } from '@plitzi/sdk-actions';
import { unusedPort } from '@plitzi/sdk-kernel/http';
import { TEST_KEYS } from '@plitzi/sdk-kernel/testing';

import { TEST_SECRET } from './auth/tests/keys';
import { createPlatform } from './platform';
import { createJsonAdapters } from '../adapters/jsonAdapters';
import { withSpace } from './tests/withSpace';
import { offlineDataOf } from '../modules/ssr/tests/offlineData';

import type { SSRServer } from '../types';
import type { UsersAdapter } from './auth/users';
import type { AccountRecord } from '@plitzi/sdk-kernel/identity';
import type { FunctionsDefinition } from '@plitzi/sdk-shared/functions';

// A space's functions read another of its people (`ctx.visitors.get`) from the server's `adapters.users`: who the
// deployment says belongs to the space, or — saying nothing — every account it keeps, public fields alone.

const MIKA: AccountRecord = { id: 9, username: 'mika', email: 'mika@example.com', active: true, verified: true };

const accounts: UsersAdapter['accounts'] = {
  findById: id => Promise.resolve(id === MIKA.id ? MIKA : undefined),
  loadAccess: () => Promise.resolve({ roles: [], permissions: [] }),
  password: { findByUsername: username => Promise.resolve(username === 'mika' ? MIKA : undefined) }
};

/** A route that asks for one of the space's people by the name in its query. */
const who: FunctionsDefinition = {
  routes: {
    'GET /who': async (request, ctx) =>
      Response.json((await ctx.visitors.get(new URL(request.url).searchParams.get('name') ?? '')) ?? null)
  }
};

let server: SSRServer | undefined;

const serve = async (users: UsersAdapter): Promise<string> => {
  const port = await unusedPort();
  server = createPlatform({
    port,
    devMode: true,
    adapters: withSpace(
      { ...createJsonAdapters({ offlineData: offlineDataOf() }), users },
      { action: () => Promise.resolve(undefined) }
    ),
    auth: { tokens: { keys: TEST_KEYS, issuer: 'https://acme.test' }, secret: TEST_SECRET },

    functions: { native: [who] }
  });
  await server.listen(port, '127.0.0.1');
  const base = `http://127.0.0.1:${String(port)}`;
  await vi.waitFor(async () => {
    expect((await fetch(`${base}/`)).status).toBe(200);
  });

  return base;
};

afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe('another of a space’s people, read by its functions', () => {
  it('is any account the server keeps, its id and username alone, when the deployment says nothing more', async () => {
    const base = await serve({ accounts, sessions: createMemoryKv() });

    expect(await (await fetch(`${base}/fn/who?name=mika`)).json()).toEqual({ id: 9, username: 'mika' });
    expect(await (await fetch(`${base}/fn/who?name=nobody`)).json()).toBeNull();
  });

  it('is who `users.visitors` says belongs to the space, and nobody else', async () => {
    const base = await serve({
      accounts,
      sessions: createMemoryKv(),
      visitors: {
        find: (_spaceId, _environment, name) =>
          Promise.resolve(
            name === 'ana' ? { id: 4, username: 'ana', name: 'Ana', email: 'kept@example.com' } : undefined
          )
      }
    });

    // What code sees of a person is filtered as it always was: never an email.
    expect(await (await fetch(`${base}/fn/who?name=ana`)).json()).toEqual({ id: 4, username: 'ana', name: 'Ana' });
    expect(await (await fetch(`${base}/fn/who?name=mika`)).json()).toBeNull();
  });
});
