import { describe, expect, it } from 'vitest';

import { createCsrf } from '@plitzi/sdk-kernel/identity';
import { createSessionCookies } from '@plitzi/sdk-kernel/identity';

import { applySessionOutcome, authPolicyRules, authRoutes } from './routes';

import type { AuthApi, AuthOutcome } from './api';
import type { AuthRequest } from './routes';
import type { CookieSink } from '@plitzi/sdk-kernel/identity';

// The `/auth` surface as data, exercised with no framework anywhere in sight — which is the property being pinned.
// A host on bare `node:http` binds these the same way an Express one does.

const cookies = createSessionCookies({ name: 'sess', domain: 'example.test' });

const carrier = (over: Partial<AuthRequest> = {}): AuthRequest => ({
  headers: {},
  hostname: 'example.test',
  ...over
});

const recordingApi = () => {
  const calls: { name: string; args: unknown[] }[] = [];
  const record =
    (name: string) =>
    (...args: unknown[]): AuthOutcome => {
      calls.push({ name, args });

      return { ok: true, body: {} };
    };

  const api = {
    describe: record('describe'),
    session: record('session'),
    login: record('login'),
    refresh: record('refresh'),
    logout: record('logout'),
    revokeSessions: record('revokeSessions'),
    exchange: record('exchange'),
    signup: record('signup'),
    forgotPassword: record('forgotPassword'),
    resetPassword: record('resetPassword'),
    validateAccount: record('validateAccount'),
    resendVerification: record('resendVerification'),
    updateProfile: record('updateProfile'),
    confirmEmailChange: record('confirmEmailChange'),
    passwordless: { request: record('passwordless.request'), complete: record('passwordless.complete') }
  } as unknown as AuthApi;

  return { api, calls };
};

const routeFor = (path: string) => {
  const { api, calls } = recordingApi();
  const route = authRoutes({ api, cookies }).find(candidate => candidate.path === path);
  if (!route) {
    throw new Error(`no route for ${path}`);
  }

  return { route, calls };
};

describe('the route table', () => {
  it('describes every flow the api offers, with its method', () => {
    const { api } = recordingApi();

    expect(authRoutes({ api, cookies }).map(route => `${route.method} ${route.path}`)).toEqual([
      'GET /capabilities',
      'GET /csrf',
      'GET /session',
      'POST /login',
      'POST /refresh',
      'POST /logout',
      'POST /sessions/revoke',
      'POST /exchange',
      'POST /signup',
      'POST /forgot-password',
      'POST /reset-password',
      'POST /validate-account',
      'POST /confirm-email',
      'POST /resend-verification-email',
      'POST /profile',
      'POST /password',
      'POST /delete-account',
      'GET /sessions',
      'POST /sessions/revoke-one',
      'POST /sessions/revoke-others',
      'POST /passwordless/request',
      'POST /passwordless/complete',
      'POST /mfa/complete',
      'GET /mfa',
      'POST /mfa/begin',
      'POST /mfa/confirm',
      'POST /mfa/disable',
      'GET /admin/accounts',
      'GET /admin/account',
      'POST /admin/account/status',
      'POST /admin/account/roles',
      'POST /admin/account/delete',
      'POST /admin/impersonate'
    ]);
  });

  /** JSON carries an all-digit value as a number; `123456` is still the code somebody typed, not a missing one. */
  it('reads a number the client sent as the text of it', async () => {
    const { route, calls } = routeFor('/validate-account');

    await route.handler(carrier({ body: { token: 123456 } }));

    expect(calls[0]?.args[0]).toBe('123456');
  });

  it('answers the session question from the actor the guard resolved, with no lookup of its own', async () => {
    const { route, calls } = routeFor('/session');
    const actor = { id: 7, permissions: [] } as unknown as NonNullable<AuthRequest['actor']>;

    await route.handler(carrier({ actor }));

    expect(calls[0]).toEqual({ name: 'session', args: [actor] });
  });

  // The precedence that makes one endpoint serve an API client and a browser. Getting it backwards is a renewal that
  // silently uses the wrong credential.
  it('renews from the body when it carries one, and from the cookie otherwise', async () => {
    const fromBody = routeFor('/refresh');
    await fromBody.route.handler(carrier({ body: { refresh_token: 'body-token' } }));

    expect(fromBody.calls[0]?.args[0]).toBe('body-token');

    const fromCookie = routeFor('/refresh');
    await fromCookie.route.handler(carrier({ headers: { cookie: 'sess_refresh=cookie-token' } }));

    expect(fromCookie.calls[0]?.args[0]).toBe('cookie-token');
  });

  it('reads the session credential from the header first, then the cookie', async () => {
    const { route, calls } = routeFor('/logout');

    await route.handler(carrier({ headers: { authorization: 'Bearer header-token', cookie: 'sess=cookie-token' } }));

    expect(calls[0]?.args).toEqual([{ accessToken: 'header-token', refreshToken: undefined }]);
  });

  it('passes string fields through as strings, whatever arrived', async () => {
    const { route, calls } = routeFor('/reset-password');

    await route.handler(carrier({ body: { token: 'tok', password: { not: 'a string' } } }));

    expect(calls[0]?.args).toEqual(['tok', '']);
  });
});

describe('applying an outcome to the cookies', () => {
  const sink = (): CookieSink & { written: string[] } => {
    const written: string[] = [];

    return {
      written,
      getHeader: () => written,
      setHeader: (_name, value) => {
        written.length = 0;
        written.push(...(Array.isArray(value) ? value : [value]));
      }
    };
  };

  it('writes the session and its readable hint together', () => {
    const res = sink();

    applySessionOutcome(
      carrier(),
      res,
      { ok: true, body: {}, session: { token: 'tok', expiresAt: Math.floor(Date.now() / 1000) + 60 } },
      cookies
    );

    expect(res.written.some(cookie => cookie.startsWith('sess='))).toBe(true);
    expect(res.written.some(cookie => cookie.startsWith('sess_hint='))).toBe(true);
  });

  it('clears all three halves on sign-out', () => {
    const res = sink();

    applySessionOutcome(carrier(), res, { ok: true, body: {}, endSession: true }, cookies);

    expect(res.written).toHaveLength(3);
    expect(res.written.every(cookie => cookie.includes('Max-Age=0'))).toBe(true);
  });

  /**
   * The CSRF token is signed over the session it belongs to, so once that session is revoked it verifies against
   * nothing and nothing depended on it going. It goes anyway: a logout that leaves a cookie behind is one somebody
   * has to reason about to dismiss.
   */
  it('drops the CSRF cookie with the session on sign-out', () => {
    const res = sink();
    const csrf = createCsrf({ secret: 'test-secret', cookie: { name: 'sess' } });

    applySessionOutcome(carrier(), res, { ok: true, body: {}, endSession: true }, cookies, csrf);

    const csrfCookie = res.written.find(cookie => cookie.startsWith('sess_csrf='));

    expect(csrfCookie).toBeDefined();
    expect(csrfCookie).toContain('Max-Age=0');
  });

  it('touches nothing when the flow failed', () => {
    const res = sink();

    applySessionOutcome(carrier(), res, { ok: false, status: 401, body: {} }, cookies);

    expect(res.written).toHaveLength(0);
  });
});

describe('the policy derived from the same table', () => {
  it('classifies every route, and only routes that exist', () => {
    const { api } = recordingApi();
    const routes = authRoutes({ api, cookies });
    const classified = authPolicyRules().flatMap(rule => rule.match as string[]);

    expect([...classified].sort()).toEqual(routes.map(route => `/auth${route.path}`).sort());
  });

  it('honours the prefix the host mounted them under', () => {
    expect(authPolicyRules('/api/auth').flatMap(rule => rule.match as string[])).toContain('/api/auth/login');
  });

  // The three that must not be public, and the reason each is not: identity and revocation are the session's own,
  // and an exchange acts for a space so it can never be anonymous.
  it('keeps session, revoke and exchange behind a credential', () => {
    const requirementOf = (path: string) =>
      authPolicyRules().find(rule => (rule.match as string[]).includes(path))?.requirement;

    expect(requirementOf('/auth/session')).toBe('actor');
    expect(requirementOf('/auth/sessions/revoke')).toBe('actor');
    expect(requirementOf('/auth/exchange')).toBe('grant');
  });

  // Renewing and ending a session must work with a lapsed access token, or a live refresh credential could never be
  // revoked — the reason these two are public despite being about an existing session.
  it('leaves refresh and logout reachable without a live session', () => {
    const publicPaths = authPolicyRules().find(rule => rule.requirement === 'public')?.match as string[];

    expect(publicPaths).toContain('/auth/refresh');
    expect(publicPaths).toContain('/auth/logout');
  });
});

/**
 * Which flows the CSRF check is applied to, and — the part that took a bug to get right — which it must not be.
 */
describe('the CSRF guard in front of the flows', () => {
  const build = () => {
    const { api, calls } = recordingApi();
    const csrf = createCsrf({ secret: 'csrf-secret', cookie: { name: 'sess' } });
    const routes = authRoutes({ api, cookies, csrf });

    const call = (path: string, req: Partial<AuthRequest> = {}) => {
      const route = routes.find(candidate => candidate.path === path);
      if (!route) {
        throw new Error(`no route for ${path}`);
      }

      return route.handler(carrier(req));
    };

    return { call, calls, csrf };
  };

  const signedIn = { cookie: 'sess=live-token' };

  it('refuses a cookie-authenticated write that brought no token', async () => {
    const { call, calls } = build();

    expect(await call('/profile', { headers: signedIn })).toMatchObject({ status: 403, body: { reason: 'missing' } });
    expect(calls).toHaveLength(0);
  });

  it('lets one through with a token bound to that session', async () => {
    const { call, csrf } = build();
    const headers = { ...signedIn, 'x-csrf-token': csrf.issue('live-token') };

    expect(await call('/profile', { headers })).toMatchObject({ ok: true });
  });

  /**
   * The bug this exists for. A browser that still holds a lapsed session cookie — or somebody signing into a second
   * account — was refused a sign-in with a 403, because the default check only asks whether a session cookie is
   * there. The flow does not act on that session; it replaces it.
   */
  it('never demands a token to sign in, even from a browser holding a stale session', async () => {
    const { call } = build();

    for (const path of ['/login', '/signup', '/passwordless/request', '/reset-password', '/confirm-email']) {
      expect(await call(path, { headers: signedIn })).toMatchObject({ ok: true });
    }
  });

  /** Login CSRF: another site posting credentials it controls, so the visitor is signed into the attacker's account. */
  it('refuses a sign-in another site caused', async () => {
    const { call, calls } = build();
    const fromEvil = { origin: 'https://evil.test', 'sec-fetch-site': 'cross-site' };

    for (const path of ['/login', '/passwordless/complete', '/mfa/complete']) {
      expect(await call(path, { headers: fromEvil })).toMatchObject({ status: 403 });
    }

    expect(calls).toHaveLength(0);
  });

  /** The exchange is refused unless the origin is one the space declared, which is narrower than anything here. */
  it('leaves the exchange to the origin check its own grant does', async () => {
    const { call } = build();

    expect(await call('/exchange', { headers: { origin: 'https://a-customer.test' } })).toMatchObject({ ok: true });
  });

  /** Both authenticate with the refresh credential and must work when the access token has already lapsed. */
  it('leaves refresh and logout alone', async () => {
    const { call } = build();

    expect(await call('/refresh', { headers: signedIn })).toMatchObject({ ok: true });
    expect(await call('/logout', { headers: signedIn })).toMatchObject({ ok: true });
  });

  /** A cross-origin page cannot set `Authorization`, so asking an API client for a token protects nobody. */
  it('never asks a bearer client', async () => {
    const { call } = build();

    expect(await call('/login', { headers: { authorization: 'Bearer abc' } })).toMatchObject({ ok: true });
    expect(await call('/profile', { headers: { authorization: 'Bearer abc' } })).toMatchObject({ ok: true });
  });

  it('is absent entirely when the deployment turned it off', async () => {
    const { api } = recordingApi();
    const route = authRoutes({ api, cookies }).find(candidate => candidate.path === '/profile');

    expect(await route?.handler(carrier({ headers: signedIn }))).toMatchObject({ ok: true });
  });
});

// Two sites of one domain: renewed on one, the other sent what that renewal had replaced, and signed the person out.
describe('a renewal asked with a credential already replaced', () => {
  const renew = (over: Partial<AuthRequest>) => {
    const asked: unknown[] = [];
    const { api } = recordingApi();
    const refresh = (token?: string): Promise<AuthOutcome> => {
      asked.push(token);

      return Promise.resolve(
        token === 'live'
          ? { ok: true, body: { renewed: token } }
          : { ok: false, status: 401, body: {}, endSession: true }
      );
    };
    const route = authRoutes({ api: { ...api, refresh }, cookies }).find(({ path }) => path === '/refresh');
    if (!route) {
      throw new Error('no route for /refresh');
    }

    return { outcome: Promise.resolve(route.handler(carrier(over))), asked };
  };

  it('is made with the one the browser holds', async () => {
    const { outcome, asked } = renew({ headers: { cookie: 'sess_refresh=live' }, body: { refresh_token: 'replaced' } });

    expect(await outcome).toMatchObject({ ok: true, body: { renewed: 'live' } });
    expect(asked).toEqual(['replaced', 'live']);
  });

  it('ends the session when the browser holds no other', async () => {
    const same = renew({ headers: { cookie: 'sess_refresh=replaced' }, body: { refresh_token: 'replaced' } });
    expect(await same.outcome).toMatchObject({ ok: false, endSession: true });
    expect(same.asked).toEqual(['replaced']);

    const none = renew({ body: { refresh_token: 'replaced' } });
    expect(await none.outcome).toMatchObject({ ok: false, endSession: true });
    expect(none.asked).toEqual(['replaced']);
  });
});

describe('a refusal that clears the cookies', () => {
  const sink = (): CookieSink & { written: string[] } => {
    const written: string[] = [];

    return {
      written,
      getHeader: () => written,
      setHeader: (_name, value) => {
        written.length = 0;
        written.push(...(Array.isArray(value) ? value : [value]));
      }
    };
  };

  /**
   * The hint cookie is the browser's own reason to keep asking, and it outlives the access token deliberately. A
   * refused renewal that leaves it there is one 401 per page load for a session that ended weeks ago.
   */
  it('clears them when the flow says the session is gone', () => {
    const res = sink();

    applySessionOutcome(carrier(), res, { ok: false, status: 401, body: {}, endSession: true }, cookies);

    expect(res.written).toHaveLength(3);
    expect(res.written.every(cookie => cookie.includes('Max-Age=0'))).toBe(true);
  });

  it('still grants nothing from a failure', () => {
    const res = sink();

    applySessionOutcome(carrier(), res, { ok: false, status: 401, body: {} }, cookies);

    expect(res.written).toHaveLength(0);
  });
});
