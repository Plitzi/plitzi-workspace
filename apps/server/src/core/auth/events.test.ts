import { createHmac } from 'node:crypto';

import { describe, expect, it, vi } from 'vitest';

import { createMemoryKv } from '@plitzi/sdk-actions';
import { TEST_KEYS } from '@plitzi/sdk-kernel/testing';

import { createAuth } from './createAuth';
import { TEST_SECRET } from './tests/keys';

import type { AuthConfig } from './createAuth';
import type { AccountEventsConfig } from './events';
import type { UsersAccounts } from '@plitzi/sdk-kernel/identity';
import type { AccountRecord } from '@plitzi/sdk-kernel/identity';

// The accounts' backend telling this server what happened, signed: a blocked account's sessions end at once, a changed
// one's sessions are told who it is now — not at their next renewal.

const EVENTS_SECRET = 'the-secret-the-backend-signs-its-events-with';
const ADA: AccountRecord = { id: 7, username: 'ada', email: 'ada@example.com', active: true, verified: true };

const backend = () => {
  const rows = new Map<number, AccountRecord>([[ADA.id, ADA]]);
  const roles = { current: ['owner'] };
  const accounts: UsersAccounts = {
    verifyCredentials: (username, password) =>
      Promise.resolve(username === 'ada' && password === 'right' ? rows.get(ADA.id) : undefined),
    findById: id => Promise.resolve(rows.get(id)),
    loadAccess: () => Promise.resolve({ roles: roles.current, permissions: [] })
  };

  return { accounts, rows, roles };
};

const build = (accounts: UsersAccounts, events: Partial<AccountEventsConfig> = {}) =>
  createAuth({
    tokens: { keys: TEST_KEYS, issuer: 'https://acme.test', audience: ['https://acme.test'] },
    secret: TEST_SECRET,
    users: { accounts, sessions: createMemoryKv(), events: { secret: EVENTS_SECRET, ...events } }
  });

const signed = (body: string, secret = EVENTS_SECRET) => createHmac('sha256', secret).update(body).digest('hex');

/** The event as the backend posts it to `/auth/events`. */
const post = (auth: ReturnType<typeof build>, payload: unknown, headers: Record<string, string> = {}) => {
  const raw = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const route = auth.routes.find(entry => entry.path === '/events');
  if (!route) {
    throw new Error('no /events route');
  }

  return route.handler({
    hostname: 'acme.test',
    headers: { 'x-plitzi-signature': signed(raw), ...headers },
    rawBody: raw
  });
};

const signIn = async (auth: ReturnType<typeof build>): Promise<string> => {
  const outcome = await auth.api.login({ username: 'ada', password: 'right' });
  if (!outcome.ok || !outcome.session) {
    throw new Error('ada did not sign in');
  }

  return outcome.session.token;
};

const whoIs = (auth: ReturnType<typeof build>, token: string) =>
  auth.identity.resolveActor({ headers: { authorization: `Bearer ${token}` }, hostname: 'acme.test' });

describe('the accounts’ backend telling this server what happened', () => {
  it('ends a blocked account’s sessions at once, and says how many', async () => {
    const { accounts } = backend();
    const auth = build(accounts);
    const token = await signIn(auth);
    await signIn(auth);

    expect(await post(auth, { type: 'account.blocked', userId: 7 })).toEqual({
      ok: true,
      body: { results: [{ type: 'account.blocked', userId: 7, ended: 2, message: '2 sessions of account 7 ended' }] }
    });
    expect(await whoIs(auth, token)).toMatchObject({ ok: false });
  });

  it('tells a changed account’s sessions who it is now, and ends them if it is no longer active', async () => {
    const { accounts, rows, roles } = backend();
    const auth = build(accounts);
    const token = await signIn(auth);

    roles.current = ['staff'];
    expect(await post(auth, [{ type: 'account.changed', userId: 7 }])).toMatchObject({
      ok: true,
      body: { results: [{ refreshed: 1, ended: 0, message: '1 session told who account 7 is now' }] }
    });
    expect(await whoIs(auth, token)).toMatchObject({ ok: true, actor: { roles: ['staff'] } });

    rows.set(ADA.id, { ...ADA, active: false });
    expect(await post(auth, { type: 'account.changed', userId: 7 })).toMatchObject({
      body: { results: [{ refreshed: 0, ended: 1 }] }
    });
    expect(await whoIs(auth, token)).toMatchObject({ ok: false });
  });

  // What the deployment did itself — a tenant a task created, whose owner the accounts now say — needs no event.
  it('tells the sessions of an account the deployment changed itself (`accountChanged`), as the event would', async () => {
    const { accounts, roles } = backend();
    const auth = build(accounts);
    const token = await signIn(auth);

    roles.current = ['owner', 'support'];
    await auth.ssrIdentityAdapters.accountChanged(7);

    expect(await whoIs(auth, token)).toMatchObject({ ok: true, actor: { roles: ['owner', 'support'] } });
  });

  it('refuses an event not signed with the shared secret, before reading it', async () => {
    const { accounts } = backend();
    const auth = build(accounts);
    const token = await signIn(auth);
    const raw = JSON.stringify({ type: 'account.blocked', userId: 7 });

    expect(
      await post(auth, raw, { 'x-plitzi-signature': signed(raw, 'somebody-else-s-secret-of-enough-length') })
    ).toEqual({
      ok: false,
      status: 401,
      body: {
        error: 'The event is not signed with the secret this server shares with the backend: Signature does not match'
      }
    });
    expect(await whoIs(auth, token)).toMatchObject({ ok: true });
  });

  it('refuses what does not read as events, naming the ones there are — and applies none of a list with one wrong', async () => {
    const { accounts } = backend();
    const auth = build(accounts);
    const token = await signIn(auth);

    expect(await post(auth, 'not json')).toMatchObject({ status: 400, body: { error: 'The event is not JSON' } });
    expect(
      await post(auth, [
        { type: 'account.blocked', userId: 7 },
        { type: 'user.gone', userId: 7 }
      ])
    ).toEqual({
      ok: false,
      status: 400,
      body: {
        error:
          'The event does not read: event 2 is none of account.blocked, account.deleted, account.changed: { type, userId }'
      }
    });
    expect(await post(auth, { type: 'account.deleted', userId: '7' })).toMatchObject({
      body: { error: expect.stringContaining('names no account: its userId is the account') as string }
    });
    expect(await whoIs(auth, token)).toMatchObject({ ok: true });
  });

  it('reads a backend’s own payload and its own signature header', async () => {
    const { accounts } = backend();
    const auth = build(accounts, {
      signature: { header: 'x-salon-signature' },
      read: body =>
        typeof body === 'object' && body !== null && 'event' in body && 'uid' in body
          ? { type: body.event === 'user.disabled' ? 'account.blocked' : 'account.changed', userId: body.uid }
          : body
    });
    const token = await signIn(auth);
    const raw = JSON.stringify({ event: 'user.disabled', uid: 7 });

    expect(await post(auth, raw, { 'x-salon-signature': signed(raw) })).toMatchObject({
      ok: true,
      body: { results: [{ type: 'account.blocked', ended: 1 }] }
    });
    expect(await whoIs(auth, token)).toMatchObject({ ok: false });
  });

  it('ends the sessions through the account store when it keeps them itself', async () => {
    const clearSession = vi.fn(() => Promise.resolve());
    const auth = createAuth({
      tokens: { keys: TEST_KEYS, issuer: 'https://acme.test' },
      secret: TEST_SECRET,
      users: {
        accounts: {
          findById: () => Promise.resolve(undefined),
          loadAccess: () => Promise.resolve({ roles: [], permissions: [] }),
          verifyCredentials: () => Promise.resolve(undefined)
        },
        sessions: {
          findAccountByToken: () => Promise.resolve(undefined),
          saveSession: () => Promise.resolve(),
          clearSession
        },
        events: { secret: EVENTS_SECRET }
      }
    } satisfies AuthConfig);
    const raw = JSON.stringify([
      { type: 'account.deleted', userId: 7 },
      { type: 'account.changed', userId: 7 }
    ]);
    const route = auth.routes.find(entry => entry.path === '/events');

    expect(
      await route?.handler({ hostname: 'acme.test', headers: { 'x-plitzi-signature': signed(raw) }, rawBody: raw })
    ).toMatchObject({
      ok: true,
      body: {
        results: [
          { type: 'account.deleted', message: 'The sessions of account 7 ended' },
          {
            type: 'account.changed',
            message: 'Nothing kept here to change: the account store answers who a session is itself'
          }
        ]
      }
    });
    expect(clearSession).toHaveBeenCalledWith({ userId: 7 });
  });

  it('is public in the policy and refuses a short secret, and is not there without events', () => {
    const { accounts } = backend();

    expect(build(accounts).policy.rules).toContainEqual({ match: ['/auth/events'], requirement: 'public' });
    expect(() => build(accounts, { secret: 'short' })).toThrow(/`events.secret` is 5 characters/);
    const without = createAuth({
      tokens: { keys: TEST_KEYS, issuer: 'https://acme.test' },
      secret: TEST_SECRET,
      users: { accounts, sessions: createMemoryKv() }
    });
    expect(without.routes.some(entry => entry.path === '/events')).toBe(false);
  });
});
