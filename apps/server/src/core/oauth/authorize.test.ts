import { describe, expect, it, vi } from 'vitest';

import { handleAuthorizeStart, handleAuthorizeSubmit } from './authorize';
import { renderConsentPage } from './consentPage';

import type { OAuthParams } from './params';
import type { OAuthConfig, SSRRequest, SSRResponseHelpers } from '@plitzi/sdk-kernel/types';

const CLIENT = { clientId: 'client-1', clientName: 'Some Connector', redirectUris: ['https://host.test/cb'] };

const backingStore = () => {
  const rows = new Map<string, string>([[`oauth:client:${CLIENT.clientId}`, JSON.stringify(CLIENT)]]);

  return {
    put: (key: string, value: string) => void rows.set(key, value),
    get: (key: string) => rows.get(key),
    drop: (key: string) => void rows.delete(key),
    rows
  };
};

const params: OAuthParams = {
  response_type: 'code',
  client_id: CLIENT.clientId,
  redirect_uri: 'https://host.test/cb',
  code_challenge: 'abc',
  code_challenge_method: 'S256',
  state: 'st-1',
  scope: 'agent'
};

const request = { headers: { host: 'mcp.plitzi.test' } } as unknown as SSRRequest;

const capture = () => {
  const sent = { body: '', status: 0, headers: {} as Record<string, string> };
  const res = {
    setStatus: vi.fn((value: number) => {
      sent.status = value;
    }),
    setHeader: vi.fn((name: string, value: string) => {
      sent.headers[name] = value;
    }),
    send: vi.fn((value: string) => {
      sent.body = value;
    }),
    end: vi.fn()
  } as unknown as SSRResponseHelpers;

  return { res, sent };
};

const setup = (
  signOut?: OAuthConfig['adapters']['signOut'],
  guest?: OAuthConfig['guest'],
  loopbackRedirectsOnly?: boolean
) => {
  const store = backingStore();
  const config = {
    issuer: 'https://mcp.plitzi.test',
    signInUrl: 'https://auth.plitzi.test/login',
    guest,
    loopbackRedirectsOnly,
    adapters: {
      identify: () => Promise.resolve({ id: '7', label: 'ada@plitzi.test' }),
      grantTargets: () => Promise.resolve([{ value: 'space-1', label: 'Website' }]),
      issueToken: () => Promise.resolve({ token: 't' }),
      signOut,
      store
    }
  } as unknown as OAuthConfig;

  return { config, store };
};

const start = async (signOut?: OAuthConfig['adapters']['signOut']) => {
  const { config, store } = setup(signOut);
  const { res, sent } = capture();
  await handleAuthorizeStart(config, res, params, request);

  return { config, store, sent };
};

/**
 * The escape hatch for a browser signed in as somebody else.
 *
 * Whoever reaches this screen arrived from another application, so the only way out of the wrong account is one this
 * page offers: without it, the route back is to find the deployment's sign-out page in a second tab and start the
 * connection over from the host.
 */
describe('the grant screen / connecting as another account', () => {
  it('offers the way out when the deployment can act on it', async () => {
    const { sent } = await start(() => undefined);

    expect(sent.body).toContain('Use another account');
    expect(sent.body).toContain('name="switch"');
  });

  /** A button that pretends to do something is worse than no button: the deployment has to be able to end a session. */
  it('offers nothing when the deployment supplied no way to sign out', async () => {
    const { sent } = await start();

    expect(sent.body).not.toContain('Use another account');
  });

  /**
   * A submit, not a link. Ending a session may not hang off a URL anything can navigate to — an `<img src>` on any
   * page on the internet would then be able to sign a visitor out.
   */
  it('is a form submission rather than an address', async () => {
    const { sent } = await start(() => undefined);
    const button = /<button[^>]*name="switch"[^>]*>/u.exec(sent.body)?.[0] ?? '';

    expect(button).toContain('type="submit"');
    expect(sent.body).not.toMatch(/<a[^>]*switch/u);
  });
});

describe('the grant screen / posting "use another account"', () => {
  const submit = async (guest?: OAuthConfig['guest']) => {
    const { config, store } = setup(vi.fn(), guest);
    const { res, sent } = capture();
    // The pending record the grant screen minted, which the form carries back.
    store.put('oauth:pending:p1', JSON.stringify({ clientId: CLIENT.clientId, user: { id: '7', label: 'ada' } }));
    await handleAuthorizeSubmit(config, res, { ...params, switch: '1', pending: 'p1' }, request);

    return { config, store, sent };
  };

  it('ends the session and starts the same request over', async () => {
    const { config, sent } = await submit();

    expect(config.adapters.signOut).toHaveBeenCalledOnce();
    expect(sent.status).toBe(302);

    const location = new URL(sent.headers['Location']);
    const back = new URL(location.searchParams.get('redirect') ?? '');

    expect(location.origin + location.pathname).toBe('https://auth.plitzi.test/login');
    expect(back.origin + back.pathname).toBe('https://mcp.plitzi.test/authorize');
    expect(back.searchParams.get('client_id')).toBe(CLIENT.clientId);
    expect(back.searchParams.get('code_challenge')).toBe('abc');
    expect(back.searchParams.get('state')).toBe('st-1');
    expect(back.searchParams.get('scope')).toBe('agent');
  });

  /** The identity it vouched for is the one being abandoned: left redeemable, it is a grant open to whoever is next. */
  it('drops the pending record it was carrying', async () => {
    const { store } = await submit();

    expect(store.rows.has('oauth:pending:p1')).toBe(false);
  });

  /**
   * "Not this account" and "no account at all" are the same wish often enough that losing the second one here is the
   * whole bug: the sign-in screen only offers a way past itself when the client says it takes guests, and this
   * hand-off was the one that forgot to say so — leaving somebody who wanted the guest connection at a form they had
   * just walked away from, with no way back but the browser's history.
   */
  it('tells the sign-in screen that this server takes guests', async () => {
    const { sent } = await submit({ target: { value: 'widgets-only', label: 'Widgets only' } });

    expect(new URL(sent.headers['Location']).searchParams.get('guest')).toBe('1');
  });

  /** And says nothing when it does not: the screen would be offering a way past itself that leads nowhere. */
  it('says nothing about guests when the server takes none', async () => {
    const { sent } = await submit();

    expect(new URL(sent.headers['Location']).searchParams.get('guest')).toBeNull();
  });
});

/**
 * Anybody can register a client, name it anything and point it anywhere, then send somebody the link to this screen on
 * the deployment's own domain. What stands between that and a grant is the person reading the screen, so the screen
 * has to say who is asking and where the answer goes.
 */
describe('the grant screen / who is asking', () => {
  it('names the client and the host the grant is sent back to', async () => {
    const { sent } = await start();

    expect(sent.body).toContain('Some Connector');
    expect(sent.body).toContain('host.test');
  });

  it('escapes what the client calls itself', () => {
    const markup = renderConsentPage({
      action: '/authorize',
      hidden: {},
      targets: [{ value: 'a', label: 'A' }],
      user: { id: '1', label: 'ada' },
      client: { name: '<img src=x onerror=alert(1)>', redirectHost: 'evil.test', loopback: false },
      branding: {}
    });

    expect(markup).not.toContain('<img src=x');
    expect(markup).toContain('evil.test');
  });

  // A member of many spaces: the list scrolls in a room of its own, and the grant button after it stays in sight.
  it('keeps a long list of spaces in a scrolling room of its own, the grant button after it', () => {
    const markup = renderConsentPage({
      action: '/authorize',
      hidden: {},
      targets: Array.from({ length: 60 }, (_, index) => ({
        value: `s${String(index)}`,
        label: `Space ${String(index)}`
      })),
      user: { id: '1', label: 'ada' },
      client: { name: 'Some Connector', redirectHost: 'host.test', loopback: false },
      branding: {}
    });

    expect(markup).toMatch(/ul\.targets \{[^}]*max-height: min\(46vh, 420px\); overflow-y: auto;/);
    expect(markup.indexOf('Space 59')).toBeLessThan(markup.indexOf('Allow access'));
  });
});

/**
 * A deployment whose clients are all native apps — a CLI, a desktop app — grants the person's own session, and those
 * apps only ever listen on this computer. A client pointing anywhere else is somebody collecting sessions.
 */
describe('the grant screen / native clients only', () => {
  it('refuses a client that would be sent anywhere but this computer', async () => {
    const { config } = setup(undefined, undefined, true);
    const { res, sent } = capture();

    await handleAuthorizeStart(config, res, params, request);

    expect(sent.body).not.toContain('<form');
    expect(sent.body).toContain('this computer');
  });
});

/**
 * Registering a client is open to anybody, so the address a grant's code is sent to is the one thing that says who
 * receives what the person agreed to. A deployment whose credential is only good at certain addresses is told it.
 */
describe('the grant screen / where the grant is sent', () => {
  it('hands issueToken the redirect of this authorization', async () => {
    const { config, store } = setup();
    const issueToken = vi.fn(() => Promise.resolve({ token: 't' }));
    config.adapters.issueToken = issueToken;
    store.put('oauth:pending:p2', JSON.stringify({ clientId: CLIENT.clientId, user: { id: '7', label: 'ada' } }));

    await handleAuthorizeSubmit(config, capture().res, { ...params, pending: 'p2', target: 'space-1' }, request);

    expect(issueToken).toHaveBeenCalledOnce();
    expect(issueToken.mock.calls[0]).toEqual([
      { id: '7', label: 'ada' },
      { value: 'space-1', label: 'Website' },
      expect.objectContaining({ redirectUri: 'https://host.test/cb' })
    ]);
  });
});

/** A server mounted under a prefix is reached there: the address to come back to keeps the issuer's own path. */
describe('the grant screen / mounted under a prefix', () => {
  it('sends a signed-out visitor back to the prefixed /authorize', async () => {
    const { config } = setup();
    const prefixed = { ...config, issuer: 'https://api.plitzi.test/space-auth' };
    prefixed.adapters = { ...config.adapters, identify: () => Promise.resolve(undefined) };
    const { res, sent } = capture();

    await handleAuthorizeStart(prefixed, res, params, request);

    const back = new URL(new URL(sent.headers['Location']).searchParams.get('redirect') ?? '');
    expect(back.origin + back.pathname).toBe('https://api.plitzi.test/space-auth/authorize');
  });

  it('posts the grant to the prefixed /authorize', async () => {
    const { config } = setup();
    const { res, sent } = capture();

    await handleAuthorizeStart({ ...config, issuer: 'https://api.plitzi.test/space-auth' }, res, params, request);

    expect(sent.body).toContain('action="/space-auth/authorize"');
  });
});

describe('the grant screen / markup', () => {
  it('escapes what a deployment puts around the form', () => {
    const markup = renderConsentPage({
      action: '/authorize',
      hidden: { state: '"><script>alert(1)</script>' },
      targets: [{ value: 'a', label: 'A' }],
      user: { id: '1', label: 'ada' },
      canSwitchUser: true,
      client: { name: 'Some Connector', redirectHost: 'host.test', loopback: false },
      branding: {}
    });

    expect(markup).not.toContain('<script>alert(1)</script>');
    expect(markup).toContain('&quot;&gt;&lt;script&gt;');
  });
});
