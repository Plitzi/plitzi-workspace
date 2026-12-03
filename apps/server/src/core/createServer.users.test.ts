import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { createMemoryKv } from '@plitzi/sdk-actions';
import { unusedPort } from '@plitzi/sdk-kernel/http';
import { TEST_KEYS } from '@plitzi/sdk-kernel/testing';

import { createAuth } from './auth/createAuth';
import { workerIdentity } from './auth/identity';
import { TEST_SECRET } from './auth/tests/keys';
import { createServer } from './createServer';
import { createJsonAdapters } from '../adapters/jsonAdapters';
import { offlineDataOf } from '../modules/ssr/tests/offlineData';

import type { SSRServer } from '../types';
import type { AuthSettings } from './auth/createAuth';
import type { UsersAdapter } from './auth/users';
import type { SSRContext } from './http/pageContext';
import type { Stage } from '@plitzi/sdk-kernel/http';
import type { AccountRecord } from '@plitzi/sdk-kernel/identity';

// A page server whose sign-in lives on another host — an API of the deployment's own — reads who a request is from the
// same `adapters.users` and serves no `/auth` flow (`auth.flows: false`); a worker beside it answers the same.

const ADA: AccountRecord = { id: 7, username: 'ada', email: 'ada@example.com', active: true, verified: true };

const users: UsersAdapter = {
  accounts: {
    findById: id => Promise.resolve(id === ADA.id ? ADA : undefined),
    loadAccess: () => Promise.resolve({ roles: ['member'], permissions: [] }),
    verifyCredentials: (username, password) =>
      Promise.resolve(username === 'ada' && password === 'right' ? ADA : undefined)
  },
  sessions: createMemoryKv(),
  // What the deployment keeps of who holds what, beyond the account's own roles.
  access: user => Promise.resolve({ ...user, permissions: ['spaceUpdate'] })
};

const settings: AuthSettings = {
  tokens: { keys: TEST_KEYS, issuer: 'https://acme.test' },
  secret: TEST_SECRET,
  platform: { origins: ['https://app.acme.test'] }
};

/** A write of the deployment's, after the guard: what a cross-site write would reach. */
const writeStage: Stage<SSRContext> = ctx => {
  if (ctx.req.path !== '/x/op') {
    return false;
  }

  ctx.res.setStatus(200);
  ctx.res.send('done');

  return true;
};

/** A session as the API that serves `/auth` signs one in: the same users, the same settings. */
const signIn = async (): Promise<string> => {
  const outcome = await createAuth({ users, ...settings }).api.login({ username: 'ada', password: 'right' });
  if (!outcome.ok || !outcome.session) {
    throw new Error('ada did not sign in');
  }

  return outcome.session.token;
};

const PORT = await unusedPort();
const BASE = `http://127.0.0.1:${String(PORT)}`;
let server: SSRServer;

beforeAll(async () => {
  server = createServer(
    {
      port: PORT,
      devMode: true,
      adapters: { ...createJsonAdapters({ offlineData: offlineDataOf() }), users },
      auth: { ...settings, flows: false }
    },
    { data: [writeStage] }
  );
  await server.listen(PORT, '127.0.0.1');
  await vi.waitFor(async () => {
    expect((await fetch(`${BASE}/`)).status).toBe(200);
  });
});

afterAll(async () => {
  await server.close();
});

describe('a page server whose sign-in lives elsewhere', () => {
  it('serves no /auth flow of its own', async () => {
    expect((await fetch(`${BASE}/auth/capabilities`)).status).toBe(404);
    expect(
      (
        await fetch(`${BASE}/auth/login`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ username: 'ada', password: 'right' })
        })
      ).status
    ).not.toBe(200);
  });

  it('takes the writes of the deployment’s own sites (auth.platform.origins) as its own, and refuses another’s', async () => {
    const write = (origin: string) =>
      fetch(`${BASE}/x/op`, { method: 'POST', headers: { 'sec-fetch-site': 'cross-site', origin } });

    expect((await write('https://app.acme.test')).status).toBe(200);
    expect((await write('https://evil.test')).status).toBe(403);
  });

  it('knows who a request is, through access, as the API that signed them in does', async () => {
    const token = await signIn();
    const page = await fetch(`${BASE}/`, { headers: { authorization: `Bearer ${token}` } });

    expect(page.status).toBe(200);
    expect(await page.text()).toMatch(/"username":"ada"[^}]*"permissions":\["spaceUpdate"\]/);
  });
});

describe('a worker beside the page servers', () => {
  it('answers who a request is the same way: its session, through access', async () => {
    const token = await signIn();
    const identity = workerIdentity({ adapters: { users }, auth: settings });

    expect(
      await identity.getUser({ headers: { authorization: `Bearer ${token}` }, hostname: 'acme.test', ctx: {} } as never) // The request fields `getUser` reads.
    ).toMatchObject({ id: 7, username: 'ada', permissions: ['spaceUpdate'] });
  });
});

describe('who a request is, given the old way', () => {
  it('is refused at start, naming what replaces it', () => {
    const loose = {
      ...createJsonAdapters({ offlineData: offlineDataOf() }),
      getUser: () => Promise.resolve(undefined)
    };

    expect(() => createServer({ port: PORT + 1, adapters: loose })).toThrow(
      /createServer's adapters do not take getUser: who signs in is adapters\.users/
    );
  });

  it('is refused at start when how its sessions travel is given beside auth, naming where each is said now', () => {
    const loose = {
      port: PORT + 1,
      adapters: { ...createJsonAdapters({ offlineData: offlineDataOf() }), users },
      auth: settings,
      sessionRenewal: false,
      authCookie: { name: 'other' }
    };

    expect(() => createServer(loose)).toThrow(
      'createServer does not take authCookie, sessionRenewal: authCookie is auth.cookie, sessionRenewal is auth.renewal.'
    );
  });

  it('is refused at start when adapters.users has no auth to make its credentials with', () => {
    expect(() =>
      createServer({ port: PORT + 1, adapters: { ...createJsonAdapters({ offlineData: offlineDataOf() }), users } })
    ).toThrow(/adapters\.users needs auth: \{ tokens, secret \}/);
  });
});
