import { describe, expect, it, vi } from 'vitest';

import { createSessionCookies } from '@plitzi/sdk-kernel/identity';

import { createSocialAuthRouteHandlers, mountSocialAuthRoutes } from './socialRouteHandlers';

import type { AuthedRequest, RedirectResponse, SocialRouteHandler } from './types';
import type { SocialAuth } from '../auth/oauth';
import type { Actor } from '@plitzi/sdk-kernel/identity';
import type { SSRSession } from '@plitzi/sdk-kernel/types';

/**
 * Like the rest of this folder: every request and response below is an object literal. If a handler ever reached for
 * something only Express provides, it would fail here first.
 */

const cookies = createSessionCookies({ name: 'test_session' });

const session: SSRSession = { token: 'minted', expiresAt: Math.floor(Date.now() / 1000) + 3600 };

const actor: Actor = {
  id: 0,
  username: 'ada',
  email: 'ada@test.invalid',
  verified: true,
  roles: [],
  permissions: [],
  token: 'session-token',
  expiresAt: Math.floor(Date.now() / 1000) + 3600
};

const socialStub = (overrides: Partial<SocialAuth> = {}): SocialAuth =>
  ({
    list: () => [{ id: 'google', label: 'Google', url: '/auth/google/login' }],
    get: () => undefined,
    start: () =>
      Promise.resolve({ redirectTo: 'https://accounts.google.test/o/oauth2?x=1', stateCookie: 'nonce.v', ttl: 600 }),
    complete: () => Promise.resolve({ ok: true as const, redirectTo: 'https://app.test/home', account: { id: 7 } }),
    ...overrides
  }) as unknown as SocialAuth;

const request = (path: string, query: Record<string, unknown> = {}): AuthedRequest => ({
  path,
  hostname: 'app.test',
  headers: {},
  query
});

const response = () => {
  const state = {
    status: 200,
    body: undefined as unknown,
    redirected: undefined as string | undefined,
    headers: [] as string[]
  };

  const res: RedirectResponse = {
    status: (code: number) => {
      state.status = code;

      return res;
    },
    json: (body: unknown) => {
      state.body = body;

      return body;
    },
    redirect: (url: string) => {
      state.redirected = url;

      return url;
    },
    setHeader: (_name: string, value: string | string[]) => {
      state.headers.push(...(Array.isArray(value) ? value : [value]));
    },
    getHeader: () => undefined
  };

  return { res, state };
};

const handlersFor = (social: SocialAuth, issueSession = () => Promise.resolve(session)) =>
  createSocialAuthRouteHandlers({ social, cookies, issueSession });

const run = (
  routes: { path: string; handle: SocialRouteHandler }[],
  path: string,
  req: AuthedRequest,
  res: RedirectResponse
) => {
  const route = routes.find(entry => entry.path === path);
  if (!route) {
    throw new Error(`no route registered at ${path}`);
  }

  return route.handle(req, res);
};

describe('social auth route handlers', () => {
  it('lists exactly the providers that are configured', async () => {
    const routes = handlersFor(socialStub());
    const { res, state } = response();

    await run(routes, '/providers', request('/providers'), res);

    expect(state.status).toBe(200);
    expect(state.body).toEqual({ providers: [{ id: 'google', label: 'Google', url: '/auth/google/login' }] });
  });

  it('starts a flow: holds the state in a cookie and sends the browser to the provider', async () => {
    const routes = handlersFor(socialStub());
    const { res, state } = response();

    await run(routes, '/:provider/login', request('/google/login', { redirect: 'https://app.test/back' }), res);

    expect(state.redirected).toBe('https://accounts.google.test/o/oauth2?x=1');
    expect(state.headers.join(';')).toContain('nonce.v');
  });

  it('reads the provider from the path when the host router fills in no params', async () => {
    const start = vi.fn(() => Promise.resolve({ redirectTo: 'https://p.test/go', stateCookie: 'n', ttl: 60 }));
    const routes = handlersFor(socialStub({ start }));
    const { res } = response();

    await run(routes, '/:provider/login', request('/github/login'), res);

    expect(start).toHaveBeenCalledWith('github', undefined);
  });

  it('answers which single sign-on an address has, and a 404 that says so when its domain has none', async () => {
    const sso = vi.fn((email: string) =>
      Promise.resolve(
        email === 'ada@acme.test'
          ? { provider: { id: 'sso-1', label: 'Acme', url: '/auth/sso-1/login' } }
          : { error: 'elsewhere.test has no single sign-on here: sign in another way' }
      )
    );
    const routes = handlersFor(socialStub({ sso }));
    const found = response();
    const none = response();

    await run(routes, '/sso', request('/sso', { email: 'ada@acme.test' }), found.res);
    await run(routes, '/sso', request('/sso', { email: 'bob@elsewhere.test' }), none.res);

    expect(found.state).toMatchObject({ status: 200, body: { provider: { id: 'sso-1' } } });
    expect(none.state).toMatchObject({
      status: 404,
      body: { error: expect.stringContaining('no single sign-on') as unknown }
    });
  });

  it('says a provider cannot be reached when starting it throws, rather than hanging', async () => {
    const routes = handlersFor(socialStub({ start: () => Promise.reject(new Error('issuer down')) }));
    const { res, state } = response();

    await run(routes, '/:provider/login', request('/sso-1/login'), res);

    expect(state).toMatchObject({ status: 502, body: { error: 'sso-1 cannot be reached to sign in right now' } });
  });

  it('answers 404 for a provider that is not registered, rather than redirecting nowhere', async () => {
    const routes = handlersFor(socialStub({ start: () => Promise.resolve(undefined) }));
    const { res, state } = response();

    await run(routes, '/:provider/login', request('/nope/login'), res);

    expect(state.status).toBe(404);
    expect(state.redirected).toBeUndefined();
  });

  it('completes a flow: mints the session, writes its cookies, then redirects', async () => {
    const issueSession = vi.fn(() => Promise.resolve(session));
    const routes = handlersFor(socialStub(), issueSession);
    const { res, state } = response();

    await run(routes, '/:provider/callback', request('/google/callback', { code: 'c', state: 's' }), res);

    expect(issueSession).toHaveBeenCalledWith(7);
    expect(state.headers.join(';')).toContain('minted');
    expect(state.redirected).toBe('https://app.test/home');
  });

  /**
   * The nonce is single-use. Clearing it only on success leaves the one a failed attempt wrote sitting in the
   * browser, where a later attempt can be made to accept it.
   */
  it('clears the flow cookie even when the callback fails', async () => {
    const routes = handlersFor(
      socialStub({
        complete: () => Promise.resolve({ ok: false as const, error: 'bad state', reason: 'invalid_state' })
      })
    );
    const { res, state } = response();

    await run(routes, '/:provider/callback', request('/google/callback', { error: 'access_denied' }), res);

    expect(state.headers.join(';')).toContain('Max-Age=0');
  });

  /** An unvetted target is an open redirect, so a failure with nowhere safe to report ends at the endpoint. */
  it('answers 400 rather than bouncing a failure to an unvetted target', async () => {
    const routes = handlersFor(
      socialStub({
        complete: () => Promise.resolve({ ok: false as const, error: 'bad state', reason: 'invalid_state' })
      })
    );
    const { res, state } = response();

    await run(routes, '/:provider/callback', request('/google/callback'), res);

    expect(state.status).toBe(400);
    expect(state.redirected).toBeUndefined();
  });

  it('redirects a failure that does have a vetted target', async () => {
    const routes = handlersFor(
      socialStub({
        complete: () =>
          Promise.resolve({
            ok: false as const,
            error: 'denied',
            reason: 'access_denied',
            redirectTo: 'https://app.test/login?error=denied'
          })
      })
    );
    const { res, state } = response();

    await run(routes, '/:provider/callback', request('/google/callback'), res);

    expect(state.redirected).toBe('https://app.test/login?error=denied');
  });

  it('answers 500 and reports, rather than throwing, when minting the session fails', async () => {
    const onError = vi.fn();
    const routes = createSocialAuthRouteHandlers({
      social: socialStub(),
      cookies,
      issueSession: () => Promise.reject(new Error('database gone')),
      onError
    });
    const { res, state } = response();

    await run(routes, '/:provider/callback', request('/google/callback'), res);

    expect(state.status).toBe(500);
    expect(onError).toHaveBeenCalled();
  });

  /**
   * The shared sign-in screen ends every successful flow here, and the destination it forwards came off a link
   * somebody followed — so what this asserts is that the route never navigates anywhere the deployment has not
   * vetted. The stub answers what the real `sanitizeRedirect` does, which is the point: this route makes no
   * judgement of its own, and there is exactly one implementation of that judgement.
   */
  it('sends a vetted destination on, and refuses one it was not given', async () => {
    const sanitizeRedirect = vi.fn((target: unknown) =>
      target === 'https://app.test/spaces' ? 'https://app.test/spaces' : 'https://app.test/'
    );
    const routes = createSocialAuthRouteHandlers({
      social: socialStub({ sanitizeRedirect }),
      cookies,
      issueSession: () => Promise.resolve(session)
    });

    const allowed = response();
    await run(routes, '/continue', request('/continue', { redirect: 'https://app.test/spaces' }), allowed.res);
    expect(allowed.state.redirected).toBe('https://app.test/spaces');

    const refused = response();
    await run(routes, '/continue', request('/continue', { redirect: 'https://evil.test/copy' }), refused.res);
    expect(refused.state.redirected).toBe('https://app.test/');
  });

  /**
   * A template that could not fill its token in hands over an empty string, and a client may send nobody anywhere
   * in particular — both are ordinary, and both have to land somewhere real rather than on a blank Location.
   */
  it('lands on the default when no destination was named at all', async () => {
    const routes = createSocialAuthRouteHandlers({
      social: socialStub({
        sanitizeRedirect: (target: unknown) => (typeof target === 'string' && target ? target : 'https://app.test/')
      }),
      cookies,
      issueSession: () => Promise.resolve(session)
    });
    const { res, state } = response();

    await run(routes, '/continue', request('/continue'), res);

    expect(state.redirected).toBe('https://app.test/');
  });

  /**
   * The way back from the screen names where to go if its destination is refused: the default is where somebody lands
   * once signed in, which is the wrong page for somebody leaving without. The fallback is vetted like the destination,
   * so it cannot be the open redirect the destination is refused for being.
   */
  it('goes to a vetted fallback when the destination is refused, and to the default when that is refused too', async () => {
    const sanitizeRedirect = vi.fn((target: unknown) =>
      typeof target === 'string' && target.startsWith('https://app.test/') ? target : 'https://app.test/done'
    );
    const routes = createSocialAuthRouteHandlers({
      social: socialStub({ sanitizeRedirect }),
      cookies,
      issueSession: () => Promise.resolve(session)
    });
    const go = async (query: Record<string, string>) => {
      const { res, state } = response();
      await run(routes, '/continue', request('/continue', query), res);

      return state.redirected;
    };

    expect(await go({ redirect: 'https://app.test/docs', fallback: 'https://app.test/' })).toBe(
      'https://app.test/docs'
    );
    expect(await go({ redirect: 'app.test', fallback: 'https://app.test/' })).toBe('https://app.test/');
    expect(await go({ redirect: 'https://evil.test/', fallback: 'https://evil.test/back' })).toBe(
      'https://app.test/done'
    );
    expect(await go({ redirect: 'https://evil.test/' })).toBe('https://app.test/done');
  });

  /**
   * The deployment's own step before the destination — the first-sign-in questions — asked for a signed-in person only,
   * vetted like the destination, and never a dead end: one that throws is reported and the person goes straight on.
   */
  it('sends a signed-in person through the deployment’s step first, vetted, and straight on when it has none', async () => {
    const onError = vi.fn();
    const beforeContinue = vi.fn((user: Actor, destination: string) =>
      user.id === 1
        ? Promise.resolve(`https://app.test/welcome?redirect=${encodeURIComponent(destination)}`)
        : user.id === 2
          ? Promise.resolve('https://evil.test/')
          : user.id === 3
            ? Promise.reject(new Error('profile store down'))
            : Promise.resolve(undefined)
    );
    const routes = createSocialAuthRouteHandlers({
      social: socialStub({
        sanitizeRedirect: (target: unknown) =>
          typeof target === 'string' && target.startsWith('https://app.test/') ? target : 'https://app.test/'
      }),
      cookies,
      issueSession: () => Promise.resolve(session),
      onError,
      beforeContinue
    });
    const go = async (id?: number) => {
      const { res, state } = response();
      const req = request('/continue', { redirect: 'https://app.test/spaces' });
      await run(routes, '/continue', id === undefined ? req : { ...req, user: { ...actor, id } }, res);

      return state.redirected;
    };

    expect(await go()).toBe('https://app.test/spaces');
    expect(beforeContinue).not.toHaveBeenCalled();
    expect(await go(1)).toBe('https://app.test/welcome?redirect=https%3A%2F%2Fapp.test%2Fspaces');
    expect(await go(2)).toBe('https://app.test/');
    expect(await go(3)).toBe('https://app.test/spaces');
    expect(onError).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({ method: 'GET', path: '/continue' })
    );
    expect(await go(4)).toBe('https://app.test/spaces');
  });

  it('hangs every route on a router as a GET', () => {
    const get = vi.fn();
    mountSocialAuthRoutes(
      { get, post: vi.fn() },
      { social: socialStub(), cookies, issueSession: () => Promise.resolve(session) }
    );

    const paths = get.mock.calls.map(call => String(call[0]));

    expect(paths).toEqual(['/providers', '/continue', '/sso', '/:provider/login', '/:provider/callback']);
  });
});
