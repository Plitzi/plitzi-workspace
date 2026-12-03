import { request } from 'node:http';

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { unusedPort } from '@plitzi/sdk-kernel/http';
import { TEST_KEYS } from '@plitzi/sdk-kernel/testing';

import { TEST_SECRET } from './auth/tests/keys';
import { createServer } from './createServer';
import { createJsonAdapters } from '../adapters/jsonAdapters';
import { offlineDataOf } from '../modules/ssr/tests/offlineData';

import type { SSRServer } from '../types';
import type { AuthSettings } from './auth/createAuth';
import type { UsersAdapter } from './auth/users';
import type { AccountRecord } from '@plitzi/sdk-kernel/identity';
import type { SSRSession } from '@plitzi/sdk-kernel/types';

/**
 * The auth flows over real HTTP, through the pipeline a deployment actually gets.
 *
 * Every other auth test calls a unit and reads what it returned, which is why the whole of `/auth/login` answering
 * `200` with no body at all went unnoticed: the flow computed the right grant, and a stage in front of it — the
 * adapter-only login route, which knows how to establish a session and nothing about the account behind it — had
 * already answered and ended the response. Both halves passed their own tests. The assembly was broken.
 *
 * So these drive a listening server and assert on what a client receives. `expectJson` is the part that matters:
 * a status is not an answer, and a 2xx that carries nothing is the failure this suite exists to catch.
 */

const PORT = await unusedPort();
const BASE = `http://127.0.0.1:${PORT}`;

const store = () => {
  const account: AccountRecord = {
    id: 7,
    username: 'ada',
    email: 'ada@example.test',
    active: true,
    verified: true,
    passwordHash: 'stored-hash'
  };

  const sessions = new Map<string, { userId: number; session: SSRSession }>();
  let current: SSRSession | undefined;

  const users: UsersAdapter = {
    accounts: {
      findById: id => Promise.resolve(id === account.id ? account : undefined),
      password: {
        findByUsername: username => Promise.resolve(username === account.username ? account : undefined),
        verify: (plain, hash) => Promise.resolve(plain === 'password' && hash === 'stored-hash')
      },
      loadAccess: () => Promise.resolve({ roles: ['editor'], permissions: ['spaceUpdate'] })
    },
    sessions: {
      findAccountByToken: token => {
        const held = sessions.get(token);

        return Promise.resolve(
          held
            ? {
                id: account.id,
                username: account.username,
                email: account.email,
                verified: account.verified,
                roles: ['editor'],
                permissions: ['spaceUpdate'],
                token,
                expiresAt: held.session.expiresAt
              }
            : undefined
        );
      },
      findByRefreshToken: token =>
        Promise.resolve(
          current?.refreshToken === token ? { ...account, refreshExpiresAt: current.refreshExpiresAt } : undefined
        ),
      saveSession: (userId, session) => {
        sessions.set(session.token, { userId, session });
        current = session;

        return Promise.resolve();
      },
      clearSession: target => {
        if (target.accessToken) {
          sessions.delete(target.accessToken);
        }

        current = undefined;

        return Promise.resolve();
      }
    }
  };

  return users;
};

const auth: AuthSettings = {
  tokens: { keys: TEST_KEYS, issuer: BASE, audience: [BASE] },
  secret: TEST_SECRET,
  cookie: { name: 'test_session' },
  policy: {
    // A whole suite signs the same account in dozens of times, which is exactly what the default in-memory limit
    // exists to stop. The limiter has its own tests; here it would only make the run order matter.
    rateLimit: () => Promise.resolve(true)
  }
};

const offlineData = offlineDataOf();

let server: SSRServer;

/** A response as a client sees it: the status, the cookies, and the parsed body — asserting that there was one. */
const expectJson = async (res: Response): Promise<Record<string, unknown>> => {
  const text = await res.text();

  expect(text, `${res.status} answered with an empty body`).not.toBe('');

  return JSON.parse(text) as Record<string, unknown>;
};

/**
 * A CSRF token for whoever this cookie belongs to, or for nobody. Every cookie-authenticated write needs one — that
 * is the point of it — so the helper below fetches one rather than each test remembering to.
 */
const csrfToken = async (cookie?: string): Promise<string> => {
  const res = await fetch(`${BASE}/auth/csrf`, { headers: cookie ? { cookie } : {} });

  return ((await res.json()) as { token: string }).token;
};

const post = async (path: string, body: unknown, headers: Record<string, string> = {}): Promise<Response> =>
  fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-csrf-token': await csrfToken(headers.cookie),
      ...headers
    },
    body: JSON.stringify(body),
    redirect: 'manual'
  });

/** Deliberately without one, for the tests that prove the check is really there. */
const postWithoutCsrf = (path: string, body: unknown, headers: Record<string, string> = {}): Promise<Response> =>
  fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
    redirect: 'manual'
  });

/**
 * A posted `<form>`, as a browser sends one. Not `fetch`: it rewrites `Sec-Fetch-Mode` to `cors` — the header is
 * the browser's to set — so a test built on it would assert the redirect behaviour while never once triggering it.
 */
/**
 * A posted `<form>`, which carries its token in the body rather than a header — a form without JavaScript cannot
 * set one. Exercising that path here is the point: it is the half of the design a fetch client never touches.
 */
const navigate = async (
  path: string,
  formBody: string
): Promise<{ status: number; location: string | undefined; cookies: string[] }> => {
  const body = `${formBody}&_csrf=${encodeURIComponent(await csrfToken())}`;

  return new Promise((resolve, reject) => {
    const req = request(
      `${BASE}${path}`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/x-www-form-urlencoded',
          'content-length': Buffer.byteLength(body),
          'sec-fetch-mode': 'navigate'
        }
      },
      res => {
        res.resume();
        resolve({
          status: res.statusCode ?? 0,
          location: res.headers.location,
          cookies: res.headers['set-cookie'] ?? []
        });
      }
    );

    req.on('error', reject);
    req.end(body);
  });
};

const sessionCookie = (res: Response): string =>
  res.headers
    .getSetCookie()
    .map(cookie => cookie.split(';')[0])
    .join('; ');

beforeAll(async () => {
  server = createServer({
    port: PORT,
    devMode: true,
    adapters: { ...createJsonAdapters({ offlineData }), users: store() },
    auth
  });

  await server.listen(PORT, '127.0.0.1');

  // listen() is fire-and-forget: wait until the port actually answers rather than racing the first request.
  await vi.waitFor(async () => {
    expect((await fetch(`${BASE}/auth/capabilities`)).status).toBe(200);
  });
});

afterAll(async () => {
  await server.close();
});

describe('createServer with auth', () => {
  /**
   * The page has to be told where it signs in, or a space that declares nothing gets a form that posts nowhere: the
   * flows answer here, and nothing the page could read said so.
   */
  it('tells the pages it renders where they sign in', async () => {
    const html = await (await fetch(`${BASE}/`)).text();

    expect(html).toContain(
      JSON.stringify({
        userProvider: 'basic',
        loginUrl: '/auth/login',
        userUrl: '/auth/session',
        logoutUrl: '/auth/logout',
        revokeUrl: '/auth/sessions/revoke',
        refreshUrl: '/auth/refresh',
        sessionHintCookie: 'test_session_hint'
      })
    );
  });

  it('answers a sign-in with the grant, not just a status', async () => {
    const res = await post('/auth/login', { username: 'ada', password: 'password' });

    expect(res.status).toBe(200);

    const body = await expectJson(res);

    // The token is the point: a client that signed in must come away holding one, and the cookies alone do not
    // serve a caller that is not a browser.
    expect(body.success).toBe(true);
    expect(body.details).toMatchObject({ id: 7, username: 'ada', email: 'ada@example.test' });
    expect(typeof body.access_token).toBe('string');
    expect(res.headers.getSetCookie().some(cookie => cookie.startsWith('test_session='))).toBe(true);
  });

  it('refuses a wrong password with a reason a client can read', async () => {
    const res = await post('/auth/login', { username: 'ada', password: 'wrong' });

    expect(res.status).toBe(401);
    expect(await expectJson(res)).toMatchObject({ error: 'Invalid credentials' });
  });

  it('states what it offers, and does not offer what it was given no adapter for', async () => {
    const body = await expectJson(await fetch(`${BASE}/auth/capabilities`));

    expect(body.features).toMatchObject({ passwordLogin: true, refresh: true, signup: false });
  });

  /** The whole cycle, not the two ends of it: a session that cannot renew is one that quietly expires. */
  it('carries a session through session, refresh and logout', async () => {
    const login = await post('/auth/login', { username: 'ada', password: 'password' });
    const cookie = sessionCookie(login);
    const granted = await expectJson(login);

    const session = await expectJson(await fetch(`${BASE}/auth/session`, { headers: { cookie } }));
    expect(session.details).toMatchObject({ id: 7, roles: ['editor'], permissions: ['spaceUpdate'] });

    const refreshed = await expectJson(await post('/auth/refresh', {}, { cookie }));
    expect(typeof refreshed.access_token).toBe('string');
    expect(refreshed.access_token).not.toBe(granted.access_token);

    const loggedOut = await post('/auth/logout', {}, { cookie });
    expect(loggedOut.status).toBe(200);
    expect(await expectJson(loggedOut)).toMatchObject({ message: 'Logged out successfully' });

    // Cleared at the browser as well as at the source; a cookie left in place is a session that looks alive.
    expect(loggedOut.headers.getSetCookie().some(cookie => /^test_session=;/u.test(cookie))).toBe(true);
  });

  /**
   * The session cookie defaults to `SameSite=None` off localhost — a space is embedded in an iframe on somebody
   * else's domain — so the browser attaches it to cross-site requests. Without this check, any page on the
   * internet could cause an authenticated write.
   */
  it('refuses a cookie-authenticated write with no CSRF token', async () => {
    const login = await post('/auth/login', { username: 'ada', password: 'password' });
    const cookie = sessionCookie(login);

    const res = await postWithoutCsrf('/auth/sessions/revoke', {}, { cookie });

    expect(res.status).toBe(403);
    expect(await expectJson(res)).toMatchObject({ reason: 'missing' });
  });

  it('refuses a token minted for somebody else’s session', async () => {
    const mine = sessionCookie(await post('/auth/login', { username: 'ada', password: 'password' }));
    const theirs = sessionCookie(await post('/auth/login', { username: 'grace', password: 'password' }));

    const res = await postWithoutCsrf(
      '/auth/sessions/revoke',
      {},
      { cookie: mine, 'x-csrf-token': await csrfToken(theirs) }
    );

    expect(res.status).toBe(403);
    expect(await expectJson(res)).toMatchObject({ reason: 'mismatch' });
  });

  /** A bearer client cannot be forged into — no cross-origin page can set the header — so it is never asked. */
  it('asks a bearer client for no token at all', async () => {
    const granted = await expectJson(await post('/auth/login', { username: 'ada', password: 'password' }));

    const res = await postWithoutCsrf(
      '/auth/sessions/revoke',
      {},
      { authorization: `Bearer ${granted.access_token as string}` }
    );

    expect(res.status).toBe(200);
  });

  /**
   * Signing in carries no session, so there is nothing for a browser to attach and nothing to forge. Covering it
   * anyway — login CSRF — is `protectSignIn`, and it is off because it costs every client a round trip.
   */
  it('lets a sessionless sign-in through without one', async () => {
    const res = await postWithoutCsrf('/auth/login', { username: 'ada', password: 'password' });

    expect(res.status).toBe(200);
  });

  /** After signing in, the unbound token the page was holding is stale — the grant must hand over a fresh one. */
  it('re-issues a token bound to the session it just granted', async () => {
    const login = await post('/auth/login', { username: 'ada', password: 'password' });
    const issued = login.headers.getSetCookie().find(cookie => cookie.startsWith('test_session_csrf='));

    expect(issued).toBeDefined();

    const token = decodeURIComponent(issued?.split(';')[0].split('=')[1] ?? '');
    const res = await postWithoutCsrf(
      '/auth/sessions/revoke',
      {},
      { cookie: sessionCookie(login), 'x-csrf-token': token }
    );

    expect(res.status).toBe(200);
  });

  it('answers a request for a session it does not have with 401 and a reason', async () => {
    const res = await fetch(`${BASE}/auth/session`);

    expect(res.status).toBe(401);
    expect(await expectJson(res)).toMatchObject({ reason: 'missing' });
  });

  /**
   * A posted `<form>` has navigated away from the page it was on, and cannot render a JSON body — it needs a view.
   * This is what the adapter-only login stage was there for, and why removing it had to bring the behaviour along.
   */
  it('redirects a form submission instead of answering it with a body', async () => {
    const res = await navigate('/auth/login?redirect=/dashboard', 'username=ada&password=password');

    expect(res.status).toBe(303);
    expect(res.location).toBe('/dashboard');
    expect(res.cookies.some(cookie => cookie.startsWith('test_session='))).toBe(true);
  });

  it('sends a failed form submission back to the form rather than to the page it asked for', async () => {
    const res = await navigate('/auth/login?redirect=/dashboard', 'username=ada&password=wrong');

    expect(res.status).toBe(303);
    expect(res.location).toBe('/auth/login');
  });

  // An open redirect: the target has to be one of this server's own paths, whatever the query string asks for.
  it('refuses to redirect a form submission off-site', async () => {
    const res = await navigate('/auth/login?redirect=//evil.test/', 'username=ada&password=password');

    expect(res.location).toBe('/');
  });
});

/** The engine's configuration is `createPlatform`'s, or a worker's: given here it would leave every call a 404, unsaid. */
describe('createServer and the actions engine', () => {
  const adapters = createJsonAdapters({ offlineData: offlineDataOf() });

  it('refuses the connectors given apart, naming the space’s adapter that gives them now', () => {
    // What a JavaScript caller can pass, and a typed one cannot: the type leaves it out.
    const config = { adapters, connectors: {} } as unknown as Parameters<typeof createServer>[0];

    expect(() => createServer(config)).toThrow('createServer does not take connectors: connectors is adapters.space');
  });

  it.each(['action', 'functions', 'realtime'])('refuses %s, naming where it goes', key => {
    // What a JavaScript caller can pass, and a typed one cannot: the type leaves it out.
    const config = { adapters, [key]: {} } as unknown as Parameters<typeof createServer>[0];

    expect(() => createServer(config)).toThrow(
      `createServer serves pages: ${key} is the actions engine's configuration. Use createPlatform (@plitzi/sdk-server/platform)`
    );
  });
});
