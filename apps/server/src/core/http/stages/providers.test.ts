import { createServer as createHttpServer } from 'node:http';

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { createMemoryKv } from '@plitzi/sdk-actions';
import { unusedPort } from '@plitzi/sdk-kernel/http';
import { TEST_KEYS } from '@plitzi/sdk-kernel/testing';

import { createJsonAdapters } from '../../../adapters/jsonAdapters';
import { offlineDataOf } from '../../../modules/ssr/tests/offlineData';
import { TEST_SECRET } from '../../auth/tests/keys';
import { createServer } from '../../createServer';

import type { SSRServer } from '../../../types';
import type { AuthSettings } from '../../auth/createAuth';
import type { UsersAdapter } from '../../auth/users';

// Signing in through a provider, served by the page server from `adapters.users.providers`: the buttons there are, the
// flow started, an organization's own sign-on found by address, and the landing after it.

const PORT = await unusedPort();
const BASE = `http://127.0.0.1:${String(PORT)}`;

const users: UsersAdapter = {
  accounts: {
    findById: () => Promise.resolve(undefined),
    loadAccess: () => Promise.resolve({ roles: [], permissions: [] })
  },
  sessions: createMemoryKv(),
  providers: {
    credentials: { google: { clientId: 'client-1', clientSecret: 'secret-1' }, github: { clientId: '' } },
    linkAccount: () => Promise.reject(new Error('nobody comes back in these tests')),
    providerForEmail: email => Promise.resolve(email.endsWith('@acme.test') ? 'google' : undefined)
  }
};

const settings: AuthSettings = {
  tokens: { keys: TEST_KEYS, issuer: BASE },
  secret: TEST_SECRET,
  redirects: { callbackBaseUrl: BASE, default: `${BASE}/`, allowed: ['https://app.acme.test'] }
};

let server: SSRServer;

beforeAll(async () => {
  server = createServer({
    port: PORT,
    devMode: true,
    adapters: { ...createJsonAdapters({ offlineData: offlineDataOf() }), users },
    auth: settings
  });
  await server.listen(PORT, '127.0.0.1');
  await vi.waitFor(async () => {
    expect((await fetch(`${BASE}/auth/providers`)).status).toBe(200);
  });
});

afterAll(async () => {
  await server.close();
});

describe('signing in through a provider, served by the page server', () => {
  it('lists the providers it has credentials for, and nothing it would dead-end on', async () => {
    expect(await (await fetch(`${BASE}/auth/providers`)).json()).toEqual({
      providers: [{ id: 'google', label: 'Google', url: `${BASE}/auth/google/login` }]
    });
  });

  it('starts a flow: to the provider, with its state kept in a cookie and the callback on this server', async () => {
    const answer = await fetch(`${BASE}/auth/google/login?redirect=${encodeURIComponent(`${BASE}/after`)}`, {
      redirect: 'manual'
    });
    const location = new URL(answer.headers.get('location') ?? '');

    expect(answer.status).toBe(302);
    expect(location.origin).toBe('https://accounts.google.com');
    expect(location.searchParams.get('redirect_uri')).toBe(`${BASE}/auth/google/callback`);
    expect(location.searchParams.get('client_id')).toBe('client-1');
    expect(answer.headers.getSetCookie().join('; ')).toMatch(/_oauth=/);
    expect((await fetch(`${BASE}/auth/nobody/login`, { redirect: 'manual' })).status).toBe(404);
  });

  it('refuses a callback with no flow of its own, rather than landing anywhere', async () => {
    const answer = await fetch(`${BASE}/auth/google/callback?code=x&state=y`, { redirect: 'manual' });

    expect(answer.status).toBe(400);
  });

  it('finds an organization’s own sign-on by address, and says when there is none', async () => {
    const found = await fetch(`${BASE}/auth/sso?email=ana@acme.test`);
    expect(found.status).toBe(200);
    expect(await found.json()).toMatchObject({ provider: { id: 'google' } });

    const none = await fetch(`${BASE}/auth/sso?email=ana@elsewhere.test`);
    expect(none.status).toBe(404);
    expect(await none.json()).toEqual({ error: 'elsewhere.test has no single sign-on here: sign in another way' });
  });

  it('lands where it was asked when that is allowed, and on its default when not', async () => {
    const allowed = await fetch(`${BASE}/auth/continue?redirect=${encodeURIComponent('https://app.acme.test/x')}`, {
      redirect: 'manual'
    });
    expect(allowed.headers.get('location')).toBe('https://app.acme.test/x');

    const elsewhere = await fetch(`${BASE}/auth/continue?redirect=${encodeURIComponent('https://evil.test/')}`, {
      redirect: 'manual'
    });
    expect(elsewhere.headers.get('location')).toBe(`${BASE}/`);
  });

  it('is refused at start without the address providers send the browser back to', () => {
    expect(() =>
      createServer({
        port: PORT + 1,
        adapters: { ...createJsonAdapters({ offlineData: offlineDataOf() }), users },
        auth: { ...settings, redirects: {} }
      })
    ).toThrow(/adapters\.users\.providers needs auth\.redirects\.callbackBaseUrl/);
  });
});

describe('a sign-in through a provider, end to end', () => {
  const ANA = { id: 41, username: 'ana', email: 'ana@acme.test', active: true, verified: true };
  let idp: ReturnType<typeof createHttpServer>;
  let signedIn: SSRServer;
  const port = { idp: 0, server: 0 };

  beforeAll(async () => {
    port.idp = await unusedPort();
    port.server = await unusedPort();
    // The provider's token endpoint: any code is good, the profile is the provider adapter's.
    idp = createHttpServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ access_token: 'provider-token' }));
    });
    await new Promise<void>(resolve => idp.listen(port.idp, '127.0.0.1', resolve));
    const base = `http://127.0.0.1:${String(port.server)}`;
    signedIn = createServer({
      port: port.server,
      devMode: true,
      adapters: {
        ...createJsonAdapters({ offlineData: offlineDataOf() }),
        users: {
          accounts: {
            findById: id => Promise.resolve(id === ANA.id ? ANA : undefined),
            loadAccess: () => Promise.resolve({ roles: ['member'], permissions: [] })
          },
          sessions: createMemoryKv(),
          providers: {
            credentials: { acme: { clientId: 'acme-client', clientSecret: 'acme-secret' } },
            custom: {
              acme: config => ({
                id: 'acme',
                label: 'Acme',
                config,
                authorizationUrl: 'https://idp.acme.test/authorize',
                tokenUrl: `http://127.0.0.1:${String(port.idp)}/token`,
                scope: 'openid email',
                usePkce: true,
                fetchProfile: () =>
                  Promise.resolve({ id: 'acme-41', email: ANA.email, emailVerified: true, username: 'ana' })
              })
            },
            linkAccount: (_provider, profile) =>
              profile.email === ANA.email ? Promise.resolve(ANA) : Promise.reject(new Error('nobody'))
          }
        }
      },
      auth: { ...settings, tokens: { keys: TEST_KEYS, issuer: base }, redirects: { callbackBaseUrl: base } }
    });
    await signedIn.listen(port.server, '127.0.0.1');
    await vi.waitFor(async () => {
      expect((await fetch(`${base}/auth/providers`)).status).toBe(200);
    });
  });

  afterAll(async () => {
    await signedIn.close();
    await new Promise<void>(resolve => idp.close(() => resolve()));
  });

  it('comes back from the provider signed in, as whoever linkAccount says came back', async () => {
    const base = `http://127.0.0.1:${String(port.server)}`;
    const started = await fetch(`${base}/auth/acme/login?redirect=${encodeURIComponent(`${base}/after`)}`, {
      redirect: 'manual'
    });
    const state = new URL(started.headers.get('location') ?? '').searchParams.get('state') ?? '';
    const flow = started.headers
      .getSetCookie()
      .map(cookie => cookie.split(';')[0])
      .join('; ');

    const back = await fetch(`${base}/auth/acme/callback?code=c-1&state=${encodeURIComponent(state)}`, {
      headers: { cookie: flow },
      redirect: 'manual'
    });
    expect(back.status).toBe(302);
    expect(back.headers.get('location')).toBe(`${base}/after`);

    const session = back.headers
      .getSetCookie()
      .map(cookie => cookie.split(';')[0])
      .filter(cookie => !cookie.endsWith('='))
      .join('; ');
    const who = await fetch(`${base}/auth/session`, { headers: { cookie: session } });
    expect(who.status).toBe(200);
    expect(await who.json()).toMatchObject({ details: { id: 41, username: 'ana', roles: ['member'] } });
  });
});
