import { describe, expect, it, vi } from 'vitest';

import { createCarriers, presentedOrigin } from '@plitzi/sdk-kernel/identity';
import { createIdentity } from '@plitzi/sdk-kernel/identity';
import { TEST_KEYS } from '@plitzi/sdk-kernel/testing';
import { createTokens, generateTokenKeys } from '@plitzi/sdk-kernel/tokens';

import { createAuthApi } from './api';

import type { AuthApiConfig } from './api';
import type { AccountAdapters, AccountRecord } from '@plitzi/sdk-kernel/identity';

// What the auth API is for: a deployment says where its accounts live and what it wants offered, and gets the flows
// without writing them. So what is asserted here is the deciding, not the plumbing — which endpoints exist at all,
// and what each one refuses.

const tokens = createTokens({ keys: TEST_KEYS, issuer: 'https://this.test', audience: ['a'] });

const identity = createIdentity({
  tokens,
  carriers: createCarriers(() => 'session'),
  presentedOrigin,
  adapters: { findAccountByToken: () => Promise.resolve(undefined), findSpaceToken: () => Promise.resolve(undefined) }
});

const ada: AccountRecord = {
  id: 1,
  username: 'ada',
  email: 'ada@example.com',
  active: true,
  verified: true,
  passwordHash: 'pw-hashed'
};

const build = (adapters: Partial<AccountAdapters> = {}, config: AuthApiConfig = {}) =>
  createAuthApi({
    tokens,
    identity,
    config: { verifyPassword: (plain, hash) => Promise.resolve(hash === `${plain}-hashed`), ...config },
    adapters: {
      saveSession: () => Promise.resolve(),
      clearSession: () => Promise.resolve(),
      loadAccess: () => Promise.resolve({ roles: ['user'], permissions: ['spaceUpdate'] }),
      ...adapters
    }
  });

describe('what a deployment ends up offering', () => {
  // The rule that keeps a self-hoster out of trouble: a route whose adapter is missing cannot work, so it is not
  // offered rather than failing at runtime when somebody finds it.
  it('offers nothing it has no adapter for', () => {
    const api = build();

    expect(api.capabilities).toMatchObject({ passwordLogin: false, signup: false, refresh: false, exchange: false });
  });

  it('offers what the adapters make possible', () => {
    const api = build(
      { findByUsername: () => Promise.resolve(ada), findByRefreshToken: () => Promise.resolve(ada) },
      { hashPassword: p => Promise.resolve(`${p}-hashed`) }
    );

    expect(api.capabilities).toMatchObject({ passwordLogin: true, refresh: true });
  });

  // A space signing people in through an external provider wants no signup and no password reset. Declining one is
  // a single act — leave the adapter out — rather than an adapter and a flag that can disagree with each other.
  it('offers only what was actually supplied', () => {
    const api = build(
      { createAccount: () => Promise.resolve(ada) },
      { hashPassword: p => Promise.resolve(`${p}-hashed`) }
    );

    expect(api.capabilities).toMatchObject({ signup: true, passwordLogin: false, passwordReset: false });
  });

  /**
   * What a deployment offers is decided by its ADAPTERS and nothing else. Password hashing used to count too, and
   * that made "I wired up a user table and signup answers 404" a thing that happened for a reason nobody could see
   * — the missing piece was a function they had no reason to know they owed. It has a default now.
   */
  it('needs no crypto supplied to offer the flows the adapters support', () => {
    const api = build({ findByUsername: () => Promise.resolve(ada), createAccount: () => Promise.resolve(ada) });

    expect(api.capabilities).toMatchObject({ passwordLogin: true, signup: true });
  });

  it('publishes the result, so a client renders a form that matches', () => {
    const api = build({ findByUsername: () => Promise.resolve(ada) });
    const described = api.describe();

    expect(described.ok && described.body).toEqual({ features: api.capabilities });
  });

  it('answers 404 for a flow it does not offer, rather than failing inside it', async () => {
    const outcome = await build().login({ username: 'ada', password: 'pw' });

    expect(outcome).toMatchObject({ ok: false, status: 404 });
  });
});

describe('signing in', () => {
  it('mints a session and answers with the identity it belongs to', async () => {
    const saveSession = vi.fn(() => Promise.resolve());
    const api = build({ findByUsername: () => Promise.resolve(ada), saveSession });

    const outcome = await api.login({ username: 'ada', password: 'pw' });

    expect(outcome.ok).toBe(true);
    const [userId, saved, context] = saveSession.mock.calls[0] as unknown as [
      number,
      { token: string },
      { replaces?: unknown }
    ];

    expect(userId).toBe(1);
    expect(saved.token).toEqual(expect.any(String));
    // A sign-in CREATES a session rather than replacing one, which is the distinction a session table depends on.
    expect(context.replaces).toBeUndefined();
    // A grant is an identity: the client knows who it is without a follow-up call.
    expect(outcome.ok && outcome.body).toMatchObject({
      details: { id: 1, username: 'ada', permissions: ['spaceUpdate'] }
    });
    expect(outcome.ok && outcome.session?.refreshToken).toEqual(expect.any(String));
  });

  /**
   * What somebody reliably remembers about an account is the address they made it with, so a sign-in screen that says
   * "email or username" has to mean it — and this is the half that makes it true.
   */
  it('signs in with the email as well as the username', async () => {
    const findByEmail = vi.fn(() => Promise.resolve(ada));
    const api = build({ findByUsername: () => Promise.resolve(undefined), findByEmail });

    const outcome = await api.login({ username: 'ada@example.com', password: 'pw' });

    expect(outcome.ok).toBe(true);
    expect(findByEmail).toHaveBeenCalledWith('ada@example.com');
  });

  /**
   * Username first, and the email lookup does not run at all when it matched — so an account NAMED after somebody
   * else's address can never stand in front of the person who owns that address.
   */
  it('prefers the username, and does not look for an email that cannot be one', async () => {
    const findByEmail = vi.fn(() => Promise.resolve(undefined));
    const byUsername = build({ findByUsername: () => Promise.resolve(ada), findByEmail });

    expect((await byUsername.login({ username: 'ada@example.com', password: 'pw' })).ok).toBe(true);
    expect(findByEmail).not.toHaveBeenCalled();

    await build({ findByUsername: () => Promise.resolve(undefined), findByEmail }).login({
      username: 'ghost',
      password: 'pw'
    });

    expect(findByEmail).not.toHaveBeenCalled();
  });

  it('refuses a wrong password without saying which half was wrong', async () => {
    const api = build({ findByUsername: () => Promise.resolve(ada) });

    const wrongPassword = await api.login({ username: 'ada', password: 'nope' });
    const noSuchUser = await build({ findByUsername: () => Promise.resolve(undefined) }).login({
      username: 'ghost',
      password: 'pw'
    });

    expect(wrongPassword).toMatchObject({ ok: false, status: 401, body: { error: 'Invalid credentials' } });
    expect(noSuchUser).toMatchObject({ ok: false, status: 401, body: { error: 'Invalid credentials' } });
  });

  // An account created through an identity provider has no password. Comparing an empty hash is how such an account
  // gets taken over by anyone who guesses that it exists.
  it('never compares an empty hash', async () => {
    const verifyPassword = vi.fn(() => Promise.resolve(true));
    const api = build(
      { findByUsername: () => Promise.resolve({ ...ada, passwordHash: undefined }) },
      { verifyPassword }
    );

    expect(await api.login({ username: 'ada', password: '' })).toMatchObject({ ok: false });
    expect(verifyPassword).not.toHaveBeenCalled();
  });

  it('refuses an inactive account, and says so as an inactive one', async () => {
    const api = build({ findByUsername: () => Promise.resolve({ ...ada, active: false }) });

    expect(await api.login({ username: 'ada', password: 'pw' })).toMatchObject({
      ok: false,
      body: { error: 'Account is not active', reason: 'inactive' }
    });
  });

  /**
   * An address that has never answered is not a wrong password, and the person holding it is the only one who can
   * fix it. Saying which it was is the whole reason a sign-in screen can offer to send the mail again.
   */
  it('tells an unconfirmed address apart from a refused credential', async () => {
    const api = build({ findByUsername: () => Promise.resolve({ ...ada, active: false, verified: false }) });

    expect(await api.login({ username: 'ada', password: 'pw' })).toMatchObject({
      ok: false,
      status: 401,
      body: { error: 'Account is not verified', reason: 'unverified' }
    });
  });

  /**
   * And it is said to the owner only. Before the password check, "that account is not verified" answered anybody who
   * typed an address with a guess — which is a list of this deployment's accounts, handed out two requests at a time.
   */
  it('says nothing about an account to somebody who has not proved it is theirs', async () => {
    const api = build({ findByUsername: () => Promise.resolve({ ...ada, active: false, verified: false }) });

    expect(await api.login({ username: 'ada', password: 'nope' })).toMatchObject({
      ok: false,
      status: 401,
      body: { error: 'Invalid credentials' }
    });
    expect((await api.login({ username: 'ada', password: 'nope' })).body).not.toHaveProperty('reason');
  });
  /**
   * An organization that signs its people in through its own single sign-on: the right password buys no session, and
   * the refusal names the way in — said only to somebody who proved the password, like every other.
   */
  it('sends an account its organization signs in elsewhere to its single sign-on, once the password is proved', async () => {
    const refused = vi.fn(() => Promise.resolve('Acme signs in with its single sign-on: use Continue with SSO'));
    const api = build({ findByUsername: () => Promise.resolve(ada), passwordSignInRefused: refused });

    expect(await api.login({ username: 'ada', password: 'pw' })).toMatchObject({
      ok: false,
      status: 401,
      body: { error: 'Acme signs in with its single sign-on: use Continue with SSO', reason: 'sso-required' }
    });
    expect(await api.login({ username: 'ada', password: 'nope' })).toMatchObject({ status: 401 });
    expect(refused).toHaveBeenCalledTimes(1);
    expect(
      await build({
        findByUsername: () => Promise.resolve(ada),
        passwordSignInRefused: () => Promise.resolve(undefined)
      }).login({
        username: 'ada',
        password: 'pw'
      })
    ).toMatchObject({ ok: true });
  });
});

describe('renewing and ending a session', () => {
  const live = { ...ada, refreshExpiresAt: Math.floor(Date.now() / 1000) + 3600 };
  const refreshToken = tokens.generateRefreshToken(ada.id);

  it('renews on a live refresh credential, and says so as a renewable failure when it has lapsed', async () => {
    const renewed = await build({ findByRefreshToken: () => Promise.resolve(live) }).refresh(refreshToken);
    const lapsed = await build({
      findByRefreshToken: () => Promise.resolve({ ...ada, refreshExpiresAt: 1 })
    }).refresh(refreshToken);

    expect(renewed.ok).toBe(true);
    expect(lapsed).toMatchObject({ ok: false, status: 401, body: { reason: 'expired' } });
  });

  /**
   * The token carries its own deadline. A store that keeps sessions without one — a cache, a file, a table nobody
   * gave the column — renews on that, rather than refusing every renewal a day after its first sign-in.
   */
  it('renews on the token’s own expiry when the store reports none', async () => {
    const renewed = await build({ findByRefreshToken: () => Promise.resolve(ada) }).refresh(refreshToken);

    expect(renewed.ok).toBe(true);
  });

  it('refuses a token past its own expiry when the store reports none', async () => {
    vi.useFakeTimers({ now: Date.now() - (tokens.lifetimes.refresh + 60) * 1000 });
    const old = tokens.generateRefreshToken(ada.id);
    vi.useRealTimers();

    const lapsed = await build({ findByRefreshToken: () => Promise.resolve(ada) }).refresh(old);

    expect(lapsed).toMatchObject({ ok: false, status: 401, body: { reason: 'expired' }, endSession: true });
  });

  // Asked before the store is: a token this deployment never signed is refused without a lookup to answer it.
  it('refuses a malformed or foreign token before asking the store', async () => {
    const findByRefreshToken = vi.fn(() => Promise.resolve(live));
    const foreign = createTokens({ keys: generateTokenKeys('another'), issuer: 'https://this.test', audience: ['a'] });

    for (const presented of ['r', foreign.generateRefreshToken(ada.id), tokens.generateUserToken(ada.id)]) {
      expect(await build({ findByRefreshToken }).refresh(presented)).toMatchObject({
        ok: false,
        status: 401,
        endSession: true
      });
    }

    expect(findByRefreshToken).not.toHaveBeenCalled();
  });

  it('refuses a token the store hands back for another account', async () => {
    const renewed = await build({ findByRefreshToken: () => Promise.resolve({ ...live, id: 2 }) }).refresh(
      refreshToken
    );

    expect(renewed).toMatchObject({ ok: false, status: 401, endSession: true });
  });

  // The store's row stays the revocation switch, however much life the token has left.
  it('refuses a token whose row is gone', async () => {
    const revoked = await build({ findByRefreshToken: () => Promise.resolve(undefined) }).refresh(refreshToken);

    expect(revoked).toMatchObject({ ok: false, status: 401, endSession: true });
  });

  // Reachable with an expired access token on purpose: otherwise a live refresh token could never be revoked.
  it('signs out with whatever credential the caller still holds', async () => {
    const clearSession = vi.fn(() => Promise.resolve());
    const outcome = await build({ clearSession }).logout({ refreshToken: 'r' });

    expect(clearSession).toHaveBeenCalledWith({ refreshToken: 'r' });
    expect(outcome.ok && outcome.endSession).toBe(true);
  });

  it('refuses to revoke everything for a caller with no session', async () => {
    expect(await build().revokeSessions(undefined, 'all', 'api.example.com')).toMatchObject({ ok: false, status: 401 });
  });

  /** A space's visitor signing out everywhere ends their sessions on its host, and leaves the platform's standing. */
  it('ends a site’s sessions of the account, or every one, as the scope says', async () => {
    const clearSession = vi.fn(() => Promise.resolve());
    const api = build({ clearSession });

    await api.revokeSessions(7, 'site', 'Acme.Plitzi.App');
    await api.revokeSessions(7, 'all', 'acme.plitzi.app');
    await api.revokeSessions(7, '', 'acme.plitzi.app');

    expect(clearSession.mock.calls).toEqual([
      [{ userId: 7, host: 'acme.plitzi.app' }],
      [{ userId: 7 }],
      [{ userId: 7 }]
    ]);
    expect(await api.revokeSessions(7, 'device', 'acme.plitzi.app')).toMatchObject({ ok: false, status: 400 });
  });
});

describe('recovering a password', () => {
  const resetAdapters = {
    findByEmail: (email: string) => Promise.resolve(email === ada.email ? ada : undefined),
    setResetToken: vi.fn(() => Promise.resolve()),
    findByResetToken: () => Promise.resolve(ada),
    setPassword: vi.fn(() => Promise.resolve()),
    sendMail: vi.fn(() => Promise.resolve())
  };
  const resetConfig = { hashPassword: (p: string) => Promise.resolve(`${p}-hashed`), generateToken: () => 'tok' };

  // Whether an address has an account here is not something a stranger may establish by asking.
  it('answers a stranger exactly as it answers a member', async () => {
    const api = build(resetAdapters, resetConfig);

    const known = await api.forgotPassword(ada.email);
    const unknown = await api.forgotPassword('nobody@example.com');

    expect(known.ok && known.body).toEqual(unknown.ok && unknown.body);
  });

  it('ends every session when the password changes', async () => {
    const clearSession = vi.fn(() => Promise.resolve());
    const api = build({ ...resetAdapters, clearSession }, resetConfig);

    const outcome = await api.resetPassword('tok', 'new-password');

    // Whoever forced the reset, or stole the old password, must not keep a working session.
    expect(clearSession).toHaveBeenCalledWith({ userId: 1 });
    expect(outcome.ok && outcome.endSession).toBe(true);
  });
});

/**
 * A sign-up that started somewhere has to end there, and the confirmation mail is the hop that opens a new page — so
 * the destination the caller named travels to the mail, where the deployment that composes the link decides whether
 * it is one of its own. The kernel carries it and judges nothing: it has no policy to judge by.
 */
describe('the terms an account is opened under', () => {
  const made = vi.fn((account: { username: string; email: string; termsAccepted?: { version: string; at: Date } }) =>
    Promise.resolve({ ...ada, id: 4, username: account.username, email: account.email })
  );
  const signup = (config: AuthApiConfig, acceptedTerms?: boolean) =>
    build(
      {
        findByUsername: () => Promise.resolve(undefined),
        findByEmail: () => Promise.resolve(undefined),
        createAccount: made
      },
      { hashPassword: (p: string) => Promise.resolve(`${p}-hashed`), verifyOnSignup: true, ...config }
    ).signup({
      username: 'grace',
      email: 'grace@example.com',
      password: 'correct horse battery',
      ...(acceptedTerms === undefined ? {} : { acceptedTerms })
    });

  it('refuses a sign-up that does not accept them, naming the field, and makes no account', async () => {
    made.mockClear();

    expect(await signup({ terms: { version: '2026-10-31' } }, false)).toMatchObject({
      ok: false,
      status: 400,
      body: { field: 'acceptedTerms' }
    });
    expect(made).not.toHaveBeenCalled();
  });

  it('tells the store which version was accepted, and when', async () => {
    made.mockClear();

    expect(await signup({ terms: { version: '2026-10-31' } }, true)).toMatchObject({ ok: true, status: 201 });
    expect(made.mock.calls[0]?.[0].termsAccepted).toEqual({ version: '2026-10-31', at: expect.any(Date) as Date });
  });

  it('asks for nothing on a deployment that names no terms', async () => {
    made.mockClear();

    expect(await signup({})).toMatchObject({ ok: true, status: 201 });
    expect(made.mock.calls[0]?.[0]).not.toHaveProperty('termsAccepted');
  });
});

/** A deployment that holds a limit — a plan's accounts, a sign-up it closed — refuses before any account is made. */
describe('a sign-up the deployment has closed', () => {
  it('is a 403 that says why, and makes no account', async () => {
    const made = vi.fn(() => Promise.resolve({ ...ada, id: 5 }));
    const outcome = await build(
      {
        findByUsername: () => Promise.resolve(undefined),
        findByEmail: () => Promise.resolve(undefined),
        createAccount: made,
        signupRefused: () => Promise.resolve('This site takes no new accounts for now.')
      },
      { hashPassword: (p: string) => Promise.resolve(`${p}-hashed`), verifyOnSignup: true }
    ).signup({ username: 'grace', email: 'grace@example.com', password: 'correct horse battery' });

    expect(outcome).toMatchObject({
      ok: false,
      status: 403,
      body: { error: 'This site takes no new accounts for now.', reason: 'signup-closed' }
    });
    expect(made).not.toHaveBeenCalled();
  });
});

/**
 * Two sign-ups with one name at once — a double submit, two tabs — both pass the check, and the store takes one. The
 * other was answered a 500: it is the same "already taken" the check says, since that is what happened.
 */
describe('a sign-up that loses the race for its name', () => {
  const racing = (takenAfter: 'username' | 'email' | undefined) => {
    let created = false;

    return build(
      {
        findByUsername: () => Promise.resolve(created && takenAfter === 'username' ? ada : undefined),
        findByEmail: () => Promise.resolve(created && takenAfter === 'email' ? ada : undefined),
        createAccount: () => {
          created = true;

          return Promise.reject(new Error('Unique constraint failed'));
        }
      },
      { hashPassword: (p: string) => Promise.resolve(`${p}-hashed`), verifyOnSignup: true }
    ).signup({ username: 'grace', email: 'grace@example.com', password: 'correct horse battery' });
  };

  it('is told the name or the address is taken, as the check says it', async () => {
    expect(await racing('username')).toMatchObject({
      ok: false,
      status: 400,
      body: { error: 'That username is already taken', field: 'username' }
    });
    expect(await racing('email')).toMatchObject({ ok: false, status: 400, body: { field: 'email' } });
  });

  it('fails as it failed when nothing took them: the store’s own error is not hidden', async () => {
    await expect(racing(undefined)).rejects.toThrow('Unique constraint failed');
  });
});

describe('confirming an address', () => {
  type Mail = { to: string; template: string; data: Record<string, string> };

  const pending: AccountRecord = { ...ada, id: 2, email: 'pending@example.com', username: 'pending', verified: false };

  const setup = () => {
    const sendMail = vi.fn<(message: Mail) => Promise<void>>(() => Promise.resolve());
    const api = build(
      {
        findByUsername: () => Promise.resolve(undefined),
        findByEmail: (email: string) => Promise.resolve(email === pending.email ? pending : undefined),
        createAccount: account =>
          Promise.resolve({ ...ada, id: 3, username: account.username, email: account.email, verified: false }),
        setValidationToken: () => Promise.resolve(),
        findByValidationToken: () => Promise.resolve(undefined),
        setVerified: () => Promise.resolve(),
        sendMail
      },
      { hashPassword: (p: string) => Promise.resolve(`${p}-hashed`) }
    );
    const mailed = (): Mail | undefined => sendMail.mock.calls.at(-1)?.[0];

    return { api, mailed };
  };

  it('hands the destination a sign-up named to the confirmation mail', async () => {
    const { api, mailed } = setup();

    const outcome = await api.signup({
      username: 'grace',
      email: 'grace@example.com',
      password: 'correct horse battery',
      redirect: 'https://app.example.com/analytics'
    });

    expect(outcome).toMatchObject({ ok: true, status: 201 });
    expect(mailed()).toMatchObject({ template: 'validation', data: { redirect: 'https://app.example.com/analytics' } });
  });

  /** Nothing named is nothing carried — not an empty string a template would have to know to ignore. */
  it('carries no destination when the sign-up named none', async () => {
    const { api, mailed } = setup();

    await api.signup({
      username: 'hopper',
      email: 'hopper@example.com',
      password: 'correct horse battery',
      redirect: ''
    });

    expect(mailed()?.data).not.toHaveProperty('redirect');
  });

  /** A form marks the field to change: "a user exists" left the person guessing which of the two it was. */
  it('names the field that is taken', async () => {
    const { api } = setup();

    expect(
      await api.signup({ username: 'grace', email: pending.email, password: 'correct horse battery', redirect: '' })
    ).toMatchObject({ ok: false, status: 400, body: { field: 'email' } });
  });

  it('carries the destination into a link sent again', async () => {
    const { api, mailed } = setup();

    await api.resendVerification(pending.email, 'https://app.example.com/analytics');

    expect(mailed()).toMatchObject({
      to: pending.email,
      template: 'validation',
      data: { redirect: 'https://app.example.com/analytics' }
    });
  });
});

// JSON carries an all-digits password as a number. Refusing it as "credentials are required" is a lie about what
// arrived, and the client that sent it has no way to tell what it did wrong.
describe('credentials that do not arrive as strings', () => {
  it('accepts an all-digits password', async () => {
    const api = build({ findByUsername: () => Promise.resolve({ ...ada, passwordHash: '123456-hashed' }) });

    const outcome = await api.login({ username: 'ada', password: 123456 });

    expect(outcome.ok).toBe(true);
  });

  it('still refuses a body that carries no credential at all', async () => {
    const api = build({ findByUsername: () => Promise.resolve(ada) });

    expect(await api.login({ username: 'ada', password: { nested: true } })).toMatchObject({
      ok: false,
      status: 400
    });
  });
});

/**
 * A backend that keeps its own passwords (`verifyCredentials`) makes the account itself, from the password as typed:
 * handed this server's hash, it could never check that password again. It says itself which of the two is somebody's.
 */
describe('a sign-up a backend makes itself', () => {
  const registered = (answer: AccountRecord | { taken: 'username' | 'email' }) => {
    const register = vi.fn(() => Promise.resolve(answer));
    const api = build({ registerAccount: register }, { hashPassword: (p: string) => Promise.resolve(`${p}-hashed`) });

    return { api, register };
  };

  it('hands the backend the password as typed, never a hash, and answers the account made', async () => {
    const { api, register } = registered({ ...ada, id: 9, username: 'grace' });

    expect(api.capabilities).toMatchObject({ signup: true });
    expect(
      await api.signup({ username: 'grace', email: 'grace@example.com', password: 'correct horse battery' })
    ).toMatchObject({ ok: true, status: 201, body: { userId: 9 } });
    expect(register).toHaveBeenCalledWith({
      username: 'grace',
      email: 'grace@example.com',
      password: 'correct horse battery'
    });
  });

  // Turnero's sign-up said "check your inbox" and nothing came: the backend's accounts could never be confirmed.
  it('mails the address to confirm, as any sign-up, where confirming is offered', async () => {
    const mailed: { to: string; template: string }[] = [];
    const tokens: [number, string][] = [];
    const api = build({
      registerAccount: () =>
        Promise.resolve({ ...ada, id: 9, username: 'grace', email: 'grace@example.com', verified: false }),
      setValidationToken: (id: number, token: string) => {
        tokens.push([id, token]);

        return Promise.resolve();
      },
      findByValidationToken: () => Promise.resolve(undefined),
      setVerified: () => Promise.resolve(),
      sendMail: (message: { to: string; template: string }) => {
        mailed.push(message);

        return Promise.resolve();
      }
    });

    await api.signup({ username: 'grace', email: 'grace@example.com', password: 'correct horse battery' });
    await vi.waitFor(() => {
      expect(mailed).toMatchObject([{ to: 'grace@example.com', template: 'validation' }]);
    });
    expect(tokens.map(([id]) => id)).toEqual([9]);
  });

  it('says which of the two the backend says is somebody’s, for the form to mark it', async () => {
    expect(
      await registered({ taken: 'email' }).api.signup({
        username: 'grace',
        email: 'ada@example.com',
        password: 'correct horse battery'
      })
    ).toMatchObject({ ok: false, status: 400, body: { field: 'email' } });
  });
});
