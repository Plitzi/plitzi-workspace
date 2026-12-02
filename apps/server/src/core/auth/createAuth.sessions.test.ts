import { describe, expect, it, vi } from 'vitest';

import { createMemoryKv } from '@plitzi/sdk-actions';
import { TEST_KEYS } from '@plitzi/sdk-kernel/testing';

import { createAuth } from './createAuth';
import { TEST_SECRET } from './tests/keys';

import type { SessionlessAccounts } from './createAuth';
import type { AccountRecord } from '@plitzi/sdk-kernel/identity';

// A backend reached through its API: it signs people in itself (`verifyCredentials`, its `POST /login`), says who they
// are and what they hold, and keeps no session of Plitzi's — `sessions` does, in any key-value store.

const ADA: AccountRecord = { id: 7, username: 'ada', email: 'ada@example.com', active: true, verified: true };

const backendAccounts = () => {
  const rows = new Map<number, AccountRecord>([[ADA.id, ADA]]);
  const accounts: SessionlessAccounts = {
    verifyCredentials: vi.fn((username: string, password: string) =>
      Promise.resolve(username === 'ada' && password === 'right' ? rows.get(ADA.id) : undefined)
    ),
    findById: vi.fn((id: number) => Promise.resolve(rows.get(id))),
    loadAccess: vi.fn(() => Promise.resolve({ roles: ['owner'], permissions: ['bookingsManage'] }))
  };

  return { accounts, rows };
};

const build = (accounts: SessionlessAccounts) =>
  createAuth({
    tokens: { keys: TEST_KEYS, issuer: 'https://acme.test', audience: ['https://acme.test'] },
    secret: TEST_SECRET,
    adapters: accounts,
    sessions: createMemoryKv()
  });

const carrier = (token: string) => ({ headers: { authorization: `Bearer ${token}` }, hostname: 'acme.test' });

describe('createAuth over accounts that keep no session', () => {
  it('signs in through the accounts’ own check, and answers who the session is without asking them again', async () => {
    const { accounts } = backendAccounts();
    const auth = build(accounts);

    expect(auth.api.capabilities.passwordLogin).toBe(true);
    expect(auth.api.capabilities.signup).toBe(false);
    expect(await auth.api.login({ username: 'ada', password: 'wrong' })).toMatchObject({ ok: false, status: 401 });

    const signedIn = await auth.api.login({ username: 'ada', password: 'right' });
    if (!signedIn.ok || !signedIn.session) {
      throw new Error('ada did not sign in');
    }

    expect(accounts.verifyCredentials).toHaveBeenLastCalledWith('ada', 'right');
    const asked = vi.mocked(accounts.findById).mock.calls.length;
    const resolved = await auth.identity.resolveActor(carrier(signedIn.session.token));
    expect(resolved).toMatchObject({
      ok: true,
      actor: { id: 7, username: 'ada', roles: ['owner'], permissions: ['bookingsManage'] }
    });
    expect(accounts.findById).toHaveBeenCalledTimes(asked);
  });

  it('renews with the account as the accounts answer now, and signs out for good', async () => {
    const { accounts, rows } = backendAccounts();
    const auth = build(accounts);
    const signedIn = await auth.api.login({ username: 'ada', password: 'right' });
    if (!signedIn.ok || !signedIn.session?.refreshToken) {
      throw new Error('ada did not sign in');
    }

    const renewed = await auth.api.refresh(signedIn.session.refreshToken);
    if (!renewed.ok || !renewed.session?.refreshToken) {
      throw new Error('the session did not renew');
    }

    expect(await auth.identity.resolveActor(carrier(signedIn.session.token))).toMatchObject({ ok: false });
    expect(await auth.identity.resolveActor(carrier(renewed.session.token))).toMatchObject({ ok: true });

    rows.set(ADA.id, { ...ADA, active: false });
    expect(await auth.api.refresh(renewed.session.refreshToken)).toMatchObject({ ok: false, status: 401 });

    rows.set(ADA.id, ADA);
    await auth.api.logout({ accessToken: renewed.session.token });
    expect(await auth.identity.resolveActor(carrier(renewed.session.token))).toMatchObject({ ok: false });
  });

  it('refuses an account the accounts made inactive, after its password and not before', async () => {
    const { accounts, rows } = backendAccounts();
    rows.set(ADA.id, { ...ADA, active: false });

    expect(await build(accounts).api.login({ username: 'ada', password: 'right' })).toMatchObject({
      ok: false,
      status: 401,
      body: { reason: 'inactive' }
    });
  });
});
