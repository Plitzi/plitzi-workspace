import { describe, it, expect, beforeEach, beforeAll, vi } from 'vitest';

import { reportAuthFailure } from '@plitzi/sdk-shared/auth';

import BasicAuthProvider from './BasicAuthProvider';

const mockFetch = vi.fn<typeof fetch>();

const STORAGE_KEY = 'plitzi_auth_session';

const inSeconds = (offset: number) => Math.floor(Date.now() / 1000) + offset;

const jsonResponse = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

const session = (expiresAt: number) => ({
  details: { id: 1, username: 'ada', permissions: ['spaceManage'] },
  access_token: 'token',
  expire_at: expiresAt,
  refresh_token: 'refresh',
  refresh_expire_at: expiresAt + 3600
});

const storeSession = (expiresAt: number, validatedAt = inSeconds(0)) => {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      version: 1,
      user: { id: 1, username: 'ada', permissions: ['spaceManage'] },
      token: { accessToken: 'stored', expiresAt, refreshToken: 'stored-refresh' },
      validatedAt
    })
  );
};

const plitziApi = {
  loginUrl: 'https://api.example.com/auth/login',
  userUrl: 'https://api.example.com/auth/session',
  refreshUrl: 'https://api.example.com/auth/refresh',
  logoutUrl: 'https://api.example.com/auth/logout'
};

beforeAll(() => {
  vi.stubGlobal('fetch', mockFetch);
});

beforeEach(() => {
  mockFetch.mockReset();
  localStorage.clear();
  document.cookie = 'plitzi_auth_hint=; Max-Age=0';
});

describe('BasicAuthProvider grants', () => {
  it('takes identity and both tokens from a login response', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi });
    mockFetch.mockResolvedValueOnce(jsonResponse(session(inSeconds(3600))));

    const outcome = await provider.login({ username: 'ada', password: 'pw' });

    expect(outcome).toMatchObject({ ok: true, accessToken: 'token', refreshToken: 'refresh' });
    expect(provider.user).toMatchObject({ username: 'ada' });
    expect(provider.getState()).toBe('authenticated');
    // The grant carried the user, so nothing had to ask who signed in.
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('asks the identity endpoint only when the grant did not say who it was for', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi });
    mockFetch
      .mockResolvedValueOnce(jsonResponse({ access_token: 'token', expire_at: inSeconds(3600) }))
      .mockResolvedValueOnce(jsonResponse({ details: { id: 1, username: 'ada' } }));

    await provider.login({ username: 'ada', password: 'pw' });

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(provider.user).toMatchObject({ username: 'ada' });
  });

  it('sends the refresh token under the name the backend reads it by', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi, refreshTokenPath: 'refresh_token' });
    storeSession(inSeconds(-10));
    mockFetch.mockResolvedValueOnce(jsonResponse(session(inSeconds(3600))));

    await provider.init();

    expect(mockFetch.mock.calls[0][1]).toMatchObject({
      method: 'POST',
      body: JSON.stringify({ refresh_token: 'stored-refresh' })
    });
  });

  it('reports a failed login without ending up authenticated', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi });
    mockFetch.mockResolvedValueOnce(jsonResponse({ error: 'Invalid credentials', reason: 'missing' }, 401));

    expect(await provider.login({ username: 'ada', password: 'wrong' })).toEqual({ ok: false, reason: 'missing' });
    expect(provider.getState()).toBe('guest');
  });

  /**
   * The refusal a person can actually do something about, carried through by name.
   *
   * Every refusal used to arrive as `undefined`, so the screen had one sentence for all of them and it was "that
   * email or password was not right" — said to somebody whose password was right and whose inbox has the link.
   */
  it('names an unconfirmed address rather than folding it in with a wrong password', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi });
    mockFetch.mockResolvedValueOnce(jsonResponse({ error: 'Account is not verified', reason: 'unverified' }, 401));

    expect(await provider.login({ username: 'ada', password: 'pw' })).toEqual({ ok: false, reason: 'unverified' });
    expect(provider.getState()).toBe('guest');
  });
});

describe('BasicAuthProvider boot', () => {
  it('restores a stored session without asking anyone', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi });
    storeSession(inSeconds(3600));

    await provider.init();

    expect(provider.getState()).toBe('authenticated');
    expect(provider.can('spaceManage')).toBe(true);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('renews a stored session whose token has lapsed, and gets the identity back with it', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi });
    storeSession(inSeconds(-10));
    mockFetch.mockResolvedValueOnce(jsonResponse(session(inSeconds(3600))));

    await provider.init();

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockFetch.mock.calls[0][0]).toBe(plitziApi.refreshUrl);
    expect(provider.getState()).toBe('authenticated');
  });

  it('renders as a guest with no request when the hint cookie says nobody is signed in', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi, sessionHintCookie: 'plitzi_auth_hint' });
    storeSession(inSeconds(3600));

    await provider.init();

    expect(provider.getState()).toBe('guest');
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('picks up a session established by another app on the domain, with nothing in storage', async () => {
    document.cookie = `plitzi_auth_hint=${inSeconds(3600)}.${inSeconds(7200)}`;
    const provider = new BasicAuthProvider({ ...plitziApi, sessionHintCookie: 'plitzi_auth_hint' });
    mockFetch.mockResolvedValueOnce(jsonResponse(session(inSeconds(3600))));

    await provider.init();

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(provider.getState()).toBe('authenticated');
  });

  // The rule: no evidence, no request. A page that calls the API "just in case" collects a 401 for every
  // signed-out visitor on every load — a request that could never have succeeded, and noise in the logs that says
  // nothing. Evidence is a stored credential or the hint cookie; the backend judges whether it is any good.
  it('never asks anyone when the browser shows no sign of a session', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi });

    await provider.init();

    expect(provider.getState()).toBe('guest');
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('does not go looking for a 401 when a signed-out tab is focused again', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi });
    await provider.init();

    await provider.revalidate();
    document.dispatchEvent(new Event('visibilitychange'));
    await Promise.resolve();

    expect(mockFetch).not.toHaveBeenCalled();
    expect(provider.getState()).toBe('guest');
  });

  // Evidence appearing later is picked up: sign in on a sibling app and this tab notices on its next focus,
  // without having polled for it.
  it('picks up a session that appeared elsewhere when revalidating', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi, sessionHintCookie: 'plitzi_auth_hint' });
    await provider.init();
    expect(mockFetch).not.toHaveBeenCalled();

    document.cookie = `plitzi_auth_hint=${inSeconds(3600)}.${inSeconds(7200)}`;
    mockFetch.mockResolvedValueOnce(jsonResponse(session(inSeconds(3600))));

    await provider.revalidate();

    expect(provider.getState()).toBe('authenticated');
  });

  /**
   * A tab left in the background past its access token's life: the browser dropped the cookie that carried it, the
   * renewal timer never ran, and the first check on coming back is told `missing`. The session is still there to renew
   * — the hint says so — and signing out there was what a reload undid.
   */
  it('renews a session whose access cookie the browser dropped, rather than signing it out', async () => {
    document.cookie = `plitzi_auth_hint=${inSeconds(-60)}.${inSeconds(7200)}`;
    const provider = new BasicAuthProvider({ ...plitziApi, sessionHintCookie: 'plitzi_auth_hint' });
    await provider.init({ user: { id: 1, username: 'ada' }, accessToken: 'ssr', expiresAt: inSeconds(3600) });
    mockFetch
      .mockResolvedValueOnce(jsonResponse({ error: 'Authentication required', reason: 'missing' }, 401))
      .mockResolvedValueOnce(jsonResponse(session(inSeconds(3600))));

    await provider.revalidate(true);

    expect(mockFetch.mock.calls.map(([url]) => url)).toEqual([plitziApi.userUrl, plitziApi.refreshUrl]);
    expect(provider.getState()).toBe('authenticated');
  });

  it('ends a session told missing once nothing in the browser can renew it', async () => {
    document.cookie = `plitzi_auth_hint=${inSeconds(-7200)}.${inSeconds(-60)}`;
    const provider = new BasicAuthProvider({ ...plitziApi, sessionHintCookie: 'plitzi_auth_hint' });
    await provider.init({ user: { id: 1, username: 'ada' }, accessToken: 'ssr', expiresAt: inSeconds(3600) });
    mockFetch.mockResolvedValueOnce(jsonResponse({ error: 'Authentication required', reason: 'missing' }, 401));

    await provider.revalidate(true);

    expect(mockFetch.mock.calls.map(([url]) => url)).toEqual([plitziApi.userUrl]);
    expect(provider.getState()).toBe('guest');
  });

  /**
   * The session ended on the server — signed out everywhere, revoked — while this browser kept its token and the hint:
   * the page server rendered nobody, and standing on the stored token sent a page for signed-out visitors on to one
   * that sent it straight back, for ever. It is asked first, and never said signed in while it is.
   */
  it('asks before restoring a session the server that rendered the page found nobody for', async () => {
    document.cookie = `plitzi_auth_hint=${inSeconds(3600)}.${inSeconds(7200)}`;
    storeSession(inSeconds(3600));
    const provider = new BasicAuthProvider({ ...plitziApi, sessionHintCookie: 'plitzi_auth_hint' });
    const states: string[] = [];
    provider.on(event => {
      if (event.type === 'state') {
        states.push(event.state);
      }
    });
    mockFetch
      .mockResolvedValueOnce(jsonResponse({ error: 'Token Invalid', reason: 'revoked' }, 401))
      .mockResolvedValueOnce(jsonResponse({ error: 'Token Invalid', reason: 'revoked' }, 401));

    await provider.init({ serverFoundNobody: true });

    expect(states).not.toContain('authenticated');
    expect(provider.getState()).toBe('guest');
  });

  it('restores it once asked, when the session answers', async () => {
    document.cookie = `plitzi_auth_hint=${inSeconds(3600)}.${inSeconds(7200)}`;
    storeSession(inSeconds(3600));
    const provider = new BasicAuthProvider({ ...plitziApi, sessionHintCookie: 'plitzi_auth_hint' });
    mockFetch.mockResolvedValueOnce(jsonResponse({ details: { id: 1, username: 'ada' } }));

    await provider.init({ serverFoundNobody: true });

    expect(mockFetch.mock.calls.map(([url]) => url)).toEqual([plitziApi.userUrl]);
    expect(provider.getState()).toBe('authenticated');
  });

  // A space with no hint keeps its token in the browser alone: its server never sees it, and its "nobody" says nothing.
  it('restores without asking where no hint lets the server judge the session', async () => {
    storeSession(inSeconds(3600));
    const provider = new BasicAuthProvider({ ...plitziApi });

    await provider.init({ serverFoundNobody: true });

    expect(mockFetch).not.toHaveBeenCalled();
    expect(provider.getState()).toBe('authenticated');
  });

  it('trusts a server-rendered identity over everything, and stores it', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi });

    await provider.init({ user: { id: 9, username: 'grace' }, accessToken: 'ssr', expiresAt: inSeconds(3600) });

    expect(provider.getState()).toBe('authenticated');
    expect(provider.token?.accessToken).toBe('ssr');
    expect(mockFetch).not.toHaveBeenCalled();
    expect(localStorage.getItem(STORAGE_KEY)).toContain('grace');
  });

  it('reads the lifetime off the token when the backend states none', async () => {
    const jwt = `x.${btoa(JSON.stringify({ exp: inSeconds(3600) }))}.y`;
    const provider = new BasicAuthProvider({ ...plitziApi });
    mockFetch.mockResolvedValueOnce(jsonResponse({ details: { id: 1 }, access_token: jwt }));

    await provider.login({ username: 'ada', password: 'pw' });
    mockFetch.mockClear();

    const restored = new BasicAuthProvider({ ...plitziApi });
    await restored.init();

    expect(restored.getState()).toBe('authenticated');
    expect(mockFetch).not.toHaveBeenCalled();
  });
});

// The base class has to serve providers that do not sign in with a request at all — OAuth and OIDC send the browser
// to an identity provider and get it back with a code. This is the seam they hang off.
describe('AuthProvider redirect sign-in', () => {
  class RedirectProvider extends BasicAuthProvider {
    consumed = 0;

    protected consumeRedirect() {
      this.consumed += 1;
      const code = new URLSearchParams(window.location.search).get('code');
      if (!code) {
        return Promise.resolve(undefined);
      }

      return Promise.resolve({
        ok: true as const,
        user: { id: 5, username: 'redirected' },
        token: { accessToken: `exchanged-${code}`, expiresAt: inSeconds(3600), refreshToken: null }
      });
    }
  }

  it('takes a grant out of the URL before anything stored, and never asks the backend', async () => {
    window.history.replaceState({}, '', '/?code=abc123');
    storeSession(inSeconds(3600));
    const provider = new RedirectProvider({ ...plitziApi });

    await provider.init({ user: { id: 1, username: 'ada' } });

    expect(provider.getState()).toBe('authenticated');
    expect(provider.user).toMatchObject({ username: 'redirected' });
    expect(provider.token?.accessToken).toBe('exchanged-abc123');
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('falls through to the normal decision when the URL carries no grant', async () => {
    window.history.replaceState({}, '', '/');
    storeSession(inSeconds(3600));
    const provider = new RedirectProvider({ ...plitziApi });

    await provider.init();

    expect(provider.consumed).toBe(1);
    expect(provider.user).toMatchObject({ username: 'ada' });
  });
});

// A credential obtained in the browser is invisible to the server that renders the pages, which then renders every
// one of them as a guest — and the page changes under the visitor as it hydrates. Handing it over is what closes
// that gap, so this is the seam that decides whether a space using a client-side provider flickers.
describe('AuthProvider handing a browser-obtained credential to the server', () => {
  const exchangeUrl = 'https://api.example.com/auth/exchange';

  it('hands the credential over after a login and keeps the session the server issued', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi, sessionExchangeUrl: exchangeUrl, spaceKey: 'web-key' });
    mockFetch
      .mockResolvedValueOnce(jsonResponse({ details: { id: 1, username: 'ada' }, access_token: 'idp-token' }))
      .mockResolvedValueOnce(
        jsonResponse({ details: { id: 1, username: 'ada' }, access_token: 'server-token', expire_at: inSeconds(3600) })
      );

    await provider.login({ username: 'ada', password: 'pw' });

    const [url, init] = mockFetch.mock.calls[1];
    expect(url).toBe(exchangeUrl);
    expect(JSON.parse((init as RequestInit).body as string)).toEqual({ provider: 'basic', token: 'idp-token' });
    // The space credential rides along: the backend cannot check the provider against the space without it.
    expect((init as RequestInit).headers).toMatchObject({ 'x-access-token': 'web-key' });
    // The server's session wins — it is the one its cookies and its renderer will honour.
    expect(provider.token?.accessToken).toBe('server-token');
  });

  it('ends the session when the server refuses the credential, rather than failing on every later call', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi, sessionExchangeUrl: exchangeUrl, spaceKey: 'web-key' });
    mockFetch
      .mockResolvedValueOnce(jsonResponse({ details: { id: 1 }, access_token: 'idp-token' }))
      .mockResolvedValueOnce(jsonResponse({ error: 'Token Invalid', reason: 'revoked' }, 401));

    await provider.login({ username: 'ada', password: 'pw' });

    expect(provider.getState()).toBe('guest');
  });

  it('keeps a good sign-in when the hand-off cannot reach the server', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi, sessionExchangeUrl: exchangeUrl, spaceKey: 'web-key' });
    mockFetch
      .mockResolvedValueOnce(
        jsonResponse({ details: { id: 1 }, access_token: 'idp-token', expire_at: inSeconds(3600) })
      )
      .mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await provider.login({ username: 'ada', password: 'pw' });

    expect(provider.getState()).toBe('authenticated');
    expect(provider.token?.accessToken).toBe('idp-token');
  });

  it('does nothing at all when the space declares no exchange', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi });
    mockFetch.mockResolvedValueOnce(jsonResponse(session(inSeconds(3600))));

    await provider.login({ username: 'ada', password: 'pw' });

    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});

describe('BasicAuthProvider failures', () => {
  it('keeps the session when the backend cannot be reached', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi });
    storeSession(inSeconds(3600), inSeconds(-9999));
    mockFetch.mockRejectedValueOnce(new Error('offline'));

    await provider.init();

    expect(provider.getState()).toBe('authenticated');
    expect(provider.user).toMatchObject({ username: 'ada' });
  });

  it('keeps the session when the backend answers 500', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi });
    storeSession(inSeconds(3600), inSeconds(-9999));
    mockFetch.mockResolvedValueOnce(jsonResponse({ error: 'boom' }, 500));

    await provider.init();

    expect(provider.getState()).toBe('authenticated');
  });

  // The confirmation of a stored session happens behind the render, so these assert what it settles on rather than
  // what `init` returns — that gap is the point of the optimistic gate.
  it('ends the session when the backend says the credential was revoked', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi });
    storeSession(inSeconds(3600), inSeconds(-9999));
    mockFetch.mockResolvedValueOnce(jsonResponse({ error: 'Token Invalid', reason: 'revoked' }, 401));

    await provider.init();
    expect(provider.getState()).toBe('authenticated');

    await vi.waitFor(() => expect(provider.getState()).toBe('guest'));
    expect(provider.user).toBeUndefined();
  });

  it('renews rather than signing out when a refusal is renewable', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi });
    storeSession(inSeconds(3600), inSeconds(-9999));
    mockFetch
      .mockResolvedValueOnce(jsonResponse({ error: 'Token expired', reason: 'expired' }, 401))
      .mockResolvedValueOnce(jsonResponse(session(inSeconds(3600))));

    await provider.init();

    await vi.waitFor(() => expect(mockFetch).toHaveBeenCalledTimes(2));
    expect(mockFetch.mock.calls[1][0]).toBe(plitziApi.refreshUrl);
    expect(provider.getState()).toBe('authenticated');
  });

  /**
   * A renewal stays `authenticated`, so no state event carried its token: what was published from the session — the
   * builder's `userKey` — kept the one it replaced, and the builder asked with it, refused, until something re-rendered.
   */
  it('says the session changed when a renewal hands it a new token under the same state', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi });
    storeSession(inSeconds(3600), inSeconds(-9999));
    mockFetch
      .mockResolvedValueOnce(jsonResponse({ error: 'Token expired', reason: 'expired' }, 401))
      .mockResolvedValueOnce(jsonResponse(session(inSeconds(3600))));
    const events: string[] = [];
    provider.on(event => events.push(event.type));

    await provider.init();
    await vi.waitFor(() => expect(provider.token?.accessToken).toBe('token'));

    expect(provider.getState()).toBe('authenticated');
    expect(events).toContain('session');
  });

  /**
   * A tab back after a day asked everything at once with the token it had. The first refusal renewed; each later one
   * renewed again, and every renewal rotated the token the retries had just been handed — refused in turn, the
   * "Authentication required" the renewal was meant to spare.
   */
  it('answers a refusal of a token it already replaced without renewing again', async () => {
    // Its own refresh address: providers of other tests still listen on the page's channel.
    const refreshUrl = `${plitziApi.refreshUrl}?replaced`;
    const provider = new BasicAuthProvider({ ...plitziApi, refreshUrl });
    storeSession(inSeconds(3600));
    mockFetch.mockImplementation(input =>
      Promise.resolve(
        input === refreshUrl
          ? jsonResponse(session(inSeconds(3600)))
          : jsonResponse({ details: { id: 1, username: 'ada', permissions: ['spaceManage'] } })
      )
    );
    const refreshes = () => mockFetch.mock.calls.filter(([input]) => input === refreshUrl).length;
    await provider.init();

    const refused = { url: plitziApi.userUrl, credential: 'stored' };
    expect(await reportAuthFailure({ reason: 'expired', ...refused })).toBe(true);
    expect(provider.token?.accessToken).toBe('token');

    // The requests still in flight with the replaced token — `revoked` too, what its rewritten row answers.
    expect(await reportAuthFailure({ reason: 'expired', ...refused })).toBe(true);
    expect(await reportAuthFailure({ reason: 'revoked', ...refused })).toBe(true);

    expect(refreshes()).toBe(1);
    expect(provider.getState()).toBe('authenticated');
    expect(provider.token?.accessToken).toBe('token');
    provider.dispose();
  });

  it('says nothing changed when the identity is asked again and comes back the same', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi });
    storeSession(inSeconds(3600));
    mockFetch.mockImplementation(() =>
      Promise.resolve(jsonResponse({ details: { id: 1, username: 'ada', permissions: ['spaceManage'] } }))
    );
    const events: string[] = [];

    await provider.init();
    provider.on(event => events.push(event.type));
    await provider.revalidate(true);

    expect(mockFetch).toHaveBeenCalled();
    expect(provider.user).toMatchObject({ username: 'ada' });
    expect(events).not.toContain('session');
  });

  it('waits for the confirmation before rendering when the space asks it to', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi, sessionGate: 'strict' });
    storeSession(inSeconds(3600), inSeconds(-9999));
    mockFetch.mockResolvedValueOnce(jsonResponse({ error: 'Token Invalid', reason: 'revoked' }, 401));

    await provider.init();

    expect(provider.getState()).toBe('guest');
  });

  // A guest pressing a key a server action keeps for signed-in visitors: its 401 says nothing about a session here.
  it('neither renews nor ends anything when a visitor who never signed in is refused', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi });
    await provider.init();
    const expired = vi.fn();
    provider.on(event => {
      if (event.type === 'expired') {
        expired();
      }
    });

    for (const reason of ['expired', 'missing', 'revoked'] as const) {
      provider.invalidate(reason);
    }

    await Promise.resolve();
    expect(mockFetch).not.toHaveBeenCalled();
    expect(expired).not.toHaveBeenCalled();
    expect(provider.getState()).toBe('guest');
  });

  it('shares one renewal between concurrent callers', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi });
    storeSession(inSeconds(-10));
    mockFetch.mockResolvedValue(jsonResponse(session(inSeconds(3600))));

    await Promise.all([provider.init(), provider.refresh(), provider.refresh()]);

    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});

/**
 * An answer belongs to the session it was asked for. The account screen asks who is there while its "sign out" is
 * pressed; answered after the sign-out, that identity carried the old cookie, came back `ok`, and signed the person
 * straight back in — the router then read a session on the guest's own page and answered "Access Denied".
 */
describe('two holders of the session in one page', () => {
  // The page and the builder in it: the second renewal carried what the first had replaced, and its refusal signed out.
  it('renew it once between them, and both take what it answered', async () => {
    const refreshUrl = `${plitziApi.refreshUrl}?holders`;
    const page = new BasicAuthProvider({ ...plitziApi, refreshUrl });
    const builder = new BasicAuthProvider({ ...plitziApi, refreshUrl });
    storeSession(inSeconds(3600));
    await Promise.all([page.init(), builder.init()]);
    mockFetch.mockReset();
    mockFetch.mockImplementation(() => Promise.resolve(jsonResponse(session(inSeconds(7200)))));

    await Promise.all([page.refresh(), builder.refresh()]);

    expect(mockFetch.mock.calls.map(([url]) => url)).toEqual([refreshUrl]);
    expect(page.token?.accessToken).toBe('token');
    expect(builder.token?.accessToken).toBe('token');

    // The next one is asked: the answer is shared while it is under way, never kept.
    await page.refresh();
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });
});

describe('answers that arrive after the session changed', () => {
  const deferred = () => {
    let resolve: (response: Response) => void = () => undefined;
    const promise = new Promise<Response>(settle => {
      resolve = settle;
    });

    return { promise, resolve };
  };

  it('does not sign back in on an identity asked for before the sign-out', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi });
    storeSession(inSeconds(3600), inSeconds(-3600));
    mockFetch.mockResolvedValueOnce(jsonResponse(session(inSeconds(3600))));
    await provider.init();
    expect(provider.getState()).toBe('authenticated');

    const identity = deferred();
    mockFetch.mockReturnValueOnce(identity.promise).mockResolvedValueOnce(jsonResponse({}));
    const revalidating = provider.revalidate(true);
    await provider.logout();
    expect(provider.getState()).toBe('guest');

    identity.resolve(jsonResponse(session(inSeconds(3600))));
    await revalidating;

    expect(provider.getState()).toBe('guest');
    expect(provider.user).toBeUndefined();
  });

  it('does not end a new sign-in on a refusal meant for the one before it', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi });
    storeSession(inSeconds(3600), inSeconds(-3600));
    mockFetch.mockResolvedValueOnce(jsonResponse(session(inSeconds(3600))));
    await provider.init();

    const identity = deferred();
    mockFetch.mockReturnValueOnce(identity.promise).mockResolvedValueOnce(jsonResponse(session(inSeconds(3600))));
    const revalidating = provider.revalidate(true);
    await provider.login({ username: 'ada', password: 'pw' });

    identity.resolve(jsonResponse({ error: 'revoked' }, 401));
    await revalidating;

    expect(provider.getState()).toBe('authenticated');
  });
});

// The interaction offers a `token` mode, and the provider has to honour it. A rewrite that mapped only
// username/password turned every token sign-in into `{ username: '', password: '' }` — the backend answered 400
// saying credentials were required, for a flow that was never meant to send any.
describe('signing in with a token the page already holds', () => {
  it('adopts it after confirming who it belongs to, and posts nothing', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi });
    mockFetch.mockResolvedValueOnce(jsonResponse({ details: { id: 1, username: 'ada' } }));

    const outcome = await provider.login({ mode: 'token', token: 'handed-over' });

    expect(outcome).toMatchObject({ ok: true, accessToken: 'handed-over' });
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit];

    expect(url).toBe(plitziApi.userUrl);
    expect(init.method).toBe('GET');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer handed-over');
  });

  it('refuses one nothing vouches for, rather than reporting a session', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi });
    mockFetch.mockResolvedValueOnce(jsonResponse({ error: 'Token Invalid', reason: 'revoked' }, 401));

    expect(await provider.login({ mode: 'token', token: 'stale' })).toEqual({ ok: false, reason: 'revoked' });
    expect(provider.token).toBeUndefined();
  });

  it('refuses an empty token without asking anyone', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi });

    expect(await provider.login({ mode: 'token', token: '   ' })).toMatchObject({ ok: false });
    expect(mockFetch).not.toHaveBeenCalled();
  });
});

// The binding layer resolves `{{…}}` and casts what looks numeric, so an all-digits password reaches the provider as
// a number. Requiring `typeof === 'string'` sent an EMPTY password and the backend answered "credentials are
// required" — for a form the person had plainly filled in.
describe('credentials that do not arrive as strings', () => {
  it('sends an all-digits password rather than dropping it', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi });
    mockFetch.mockResolvedValueOnce(jsonResponse(session(inSeconds(3600))));

    await provider.login({ username: 'ada', password: 123456 });

    const [, init] = mockFetch.mock.calls[0] as [string, RequestInit];

    expect(JSON.parse(init.body as string)).toEqual({ username: 'ada', password: '123456' });
  });

  it('sends an all-digits username too', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi });
    mockFetch.mockResolvedValueOnce(jsonResponse(session(inSeconds(3600))));

    await provider.login({ username: 42, password: 'pw' });

    const [, init] = mockFetch.mock.calls[0] as [string, RequestInit];

    expect((JSON.parse(init.body as string) as { username: string }).username).toBe('42');
  });

  it('keeps a password exactly as typed, spaces included', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi });
    mockFetch.mockResolvedValueOnce(jsonResponse(session(inSeconds(3600))));

    await provider.login({ username: 'ada', password: '  spaced  ' });

    const [, init] = mockFetch.mock.calls[0] as [string, RequestInit];

    expect((JSON.parse(init.body as string) as { password: string }).password).toBe('  spaced  ');
  });

  // `[object Object]` is not a credential anybody typed, so it is refused rather than sent.
  it('sends nothing for a value that is not a credential', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi });
    mockFetch.mockResolvedValueOnce(jsonResponse(session(inSeconds(3600))));

    await provider.login({ username: 'ada', password: { nested: true } });

    const [, init] = mockFetch.mock.calls[0] as [string, RequestInit];

    expect((JSON.parse(init.body as string) as { password: string }).password).toBe('');
  });
});

/**
 * An undeclared endpoint is an empty string, and `fetch('')` is a request to the CURRENT page — which answers with
 * the page. The flow then "succeeded" against HTML, or failed for a reason nobody could read. A space that declared
 * no endpoint cannot perform the flow, and says so without touching the network.
 */
describe('a space that declared no endpoint', () => {
  it('does not sign in against the page it is rendered on', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const provider = new BasicAuthProvider({ ...plitziApi, loginUrl: '' });

    expect(await provider.login({ username: 'ada', password: 'pw' })).toMatchObject({ ok: false });
    expect(mockFetch).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  // `missing` alone reads exactly like a form left empty, so whoever opens the console is told what to configure.
  it('says in the console which setting is missing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    await new BasicAuthProvider({ ...plitziApi, loginUrl: '' }).login({ username: 'ada', password: 'pw' });

    expect(warn).toHaveBeenCalledWith(
      expect.stringMatching(/^\[plitzi\] auth\.login: .*loginUrl.*createServer\(\{ auth \}\)/u)
    );
    warn.mockRestore();
  });

  it('does not renew or ask for identity against it either', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi, refreshUrl: '', userUrl: '' });

    await provider.refresh();
    await provider.revalidate(true);

    expect(mockFetch).not.toHaveBeenCalled();
  });
});

/**
 * An account with a second factor: the password buys a challenge, and the code completes it. Read as a session with
 * nobody in it, the challenge ended as `inactive` — "this account cannot be used" — for an account that was fine.
 */
describe('BasicAuthProvider second factor', () => {
  const withMfa = { ...plitziApi, mfaUrl: 'https://api.example.com/auth/mfa/complete' };

  it('answers the challenge a right password bought, and announces no lost session', async () => {
    const provider = new BasicAuthProvider(withMfa);
    const events: string[] = [];
    provider.on(event => events.push(event.type));
    mockFetch.mockResolvedValueOnce(jsonResponse({ success: false, mfaRequired: true, mfaToken: 'challenge-1' }));

    const outcome = await provider.login({ username: 'ada', password: 'pw' });

    expect(outcome).toEqual({ ok: false, reason: 'mfa', mfaToken: 'challenge-1' });
    expect(provider.getState()).toBe('guest');
    expect(events).not.toContain('expired');
  });

  it('completes it with the code, and keeps the whole grant it answers with', async () => {
    const provider = new BasicAuthProvider(withMfa);
    mockFetch.mockResolvedValueOnce(jsonResponse(session(inSeconds(3600))));

    const outcome = await provider.login({ mode: 'mfa', mfaToken: 'challenge-1', code: ' 123456 ' });

    expect(outcome).toMatchObject({ ok: true, accessToken: 'token', refreshToken: 'refresh' });
    expect(provider.getState()).toBe('authenticated');
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe(withMfa.mfaUrl);
    expect(JSON.parse(init?.body as string)).toEqual({ mfaToken: 'challenge-1', code: '123456' });
  });

  it('refuses to complete without somewhere to send it, or a challenge to send', async () => {
    expect(await new BasicAuthProvider(plitziApi).login({ mode: 'mfa', mfaToken: 'challenge-1', code: '1' })).toEqual({
      ok: false,
      reason: 'missing'
    });
    expect(await new BasicAuthProvider(withMfa).login({ mode: 'mfa', mfaToken: '', code: '1' })).toEqual({
      ok: false,
      reason: 'missing'
    });
    expect(mockFetch).not.toHaveBeenCalled();
  });
});

describe('BasicAuthProvider signing out everywhere', () => {
  it('asks the backend with the session’s own token, then is nobody', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi, revokeUrl: 'https://api.example.com/auth/sessions/revoke' });
    mockFetch.mockResolvedValueOnce(jsonResponse(session(inSeconds(3600))));
    await provider.login({ username: 'ada', password: 'pw' });
    mockFetch.mockResolvedValueOnce(jsonResponse({ message: 'All sessions revoked' }));

    await provider.logoutEverywhere('all');

    const [url, init] = mockFetch.mock.calls[1] ?? [];
    expect(url).toBe('https://api.example.com/auth/sessions/revoke');
    expect(init?.body).toBe('{"scope":"all"}');
    expect(init?.headers).toMatchObject({ Authorization: 'Bearer token' });
    expect(provider.getState()).toBe('guest');
  });

  /** Never a sign-out here that left the other devices signed in. */
  it('refuses, naming the setting, when the space names no revokeUrl', async () => {
    const provider = new BasicAuthProvider({ ...plitziApi });
    mockFetch.mockResolvedValueOnce(jsonResponse(session(inSeconds(3600))));
    await provider.login({ username: 'ada', password: 'pw' });

    await expect(provider.logoutEverywhere('site')).rejects.toThrow('settings.revokeUrl');
    expect(provider.getState()).toBe('authenticated');
  });
});
