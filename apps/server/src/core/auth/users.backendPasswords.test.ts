import { describe, expect, it } from 'vitest';

import { createMemoryKv } from '@plitzi/sdk-actions';
import { TEST_KEYS } from '@plitzi/sdk-kernel/testing';

import { createAuth } from './createAuth';
import { TEST_SECRET } from './tests/keys';
import { actorFor } from './tests/lifecycle';
import { usersStores } from './users';

import type { UsersAdapter } from './users';
import type { AccountRecord } from '@plitzi/sdk-kernel/identity';

/**
 * A backend that keeps its own passwords — signing in is its `POST /login` (`verifyCredentials`) — as Turnero's salon
 * chain does: the server had no way to hand it a new password, read the current one off a hash it never had, and let a
 * session alone close the account.
 */
const ada: AccountRecord = { id: 7, username: 'ada', email: 'ada@example.com', active: true, verified: true };

const backend = () => {
  const passwords = new Map<number, string>([[7, 'first-pass-2026']]);
  const resets = new Map<string, number>();
  const mailed: { to: string; data: Record<string, string> }[] = [];
  const deleted: number[] = [];
  const accounts: UsersAdapter['accounts'] = {
    findById: id => Promise.resolve(id === 7 && !deleted.includes(7) ? ada : undefined),
    loadAccess: () => Promise.resolve({ roles: [], permissions: [] }),
    findByEmail: address => Promise.resolve(address === ada.email ? ada : undefined),
    verifyCredentials: (username, password) =>
      Promise.resolve(username === 'ada' && passwords.get(7) === password ? ada : undefined),
    changePassword: (id, password) => {
      passwords.set(id, password);

      return Promise.resolve();
    },
    recovery: {
      setResetToken: (id, token) => {
        resets.set(token, id);

        return Promise.resolve();
      },
      findByResetToken: token => Promise.resolve(resets.get(token) === 7 ? ada : undefined)
    },
    profile: {
      // The backend says a name or an address is somebody's: no store of the server's own can look it up.
      updateAccount: (_id, changes) =>
        Promise.resolve(changes.username === 'marta' ? { taken: 'username' as const } : { ...ada, ...changes }),
      deleteAccount: id => {
        deleted.push(id);

        return Promise.resolve();
      }
    },
    mail: {
      send: message => {
        mailed.push({ to: message.to, data: message.data });

        return Promise.resolve();
      }
    }
  };
  const auth = createAuth({
    tokens: { keys: TEST_KEYS, issuer: 'https://acme.test' },
    secret: TEST_SECRET,
    users: { accounts, sessions: createMemoryKv() }
  });
  const signIn = async (password: string) => {
    const outcome = await auth.api.login({ username: 'ada', password });
    if (!outcome.ok || !outcome.session) {
      throw new Error('not signed in');
    }

    return { ...actorFor(ada), token: outcome.session.token };
  };

  return { auth, passwords, mailed, deleted, signIn };
};

describe('the passwords of a backend that keeps its own', () => {
  it('are offered for a reset and a change, given `changePassword`', () => {
    const { auth } = backend();

    expect(auth.api.capabilities).toMatchObject({ passwordReset: true, passwordChange: true, accountDeletion: true });
  });

  it('are reset from the mailed link, the new password handed to the backend as typed', async () => {
    const { auth, passwords, mailed } = backend();
    await auth.api.forgotPassword('ada@example.com');
    const reset = await auth.api.resetPassword(mailed[0]?.data.resetToken ?? '', 'second-pass-2026');

    expect(reset).toMatchObject({ ok: true });
    expect(passwords.get(7)).toBe('second-pass-2026');
  });

  it('are changed by whoever knows the current one, checked by the backend itself', async () => {
    const { auth, passwords, signIn } = backend();
    const actor = await signIn('first-pass-2026');

    expect(await auth.api.changePassword(actor, 'not-the-password', 'third-pass-2026')).toMatchObject({
      ok: false,
      status: 403
    });
    expect(await auth.api.changePassword(actor, 'first-pass-2026', 'third-pass-2026')).toMatchObject({ ok: true });
    expect(passwords.get(7)).toBe('third-pass-2026');
  });

  it('take a name somebody has as the backend says it: a 409 naming the field, never a 500', async () => {
    const { auth, signIn } = backend();
    const actor = await signIn('first-pass-2026');

    expect(await auth.api.updateProfile(actor, { username: 'marta' })).toMatchObject({
      ok: false,
      status: 409,
      body: { field: 'username' }
    });
    expect(await auth.api.updateProfile(actor, { username: 'ada-lovelace' })).toMatchObject({ ok: true });
  });

  it('close the account only with the password — never the session alone', async () => {
    const { auth, deleted, signIn } = backend();
    const actor = await signIn('first-pass-2026');

    expect(await auth.api.deleteSelf(actor)).toMatchObject({ ok: false, status: 403 });
    expect(await auth.api.deleteSelf(actor, 'wrong-pass')).toMatchObject({ ok: false, status: 403 });
    expect(deleted).toEqual([]);
    expect(await auth.api.deleteSelf(actor, 'first-pass-2026')).toMatchObject({ ok: true });
    expect(deleted).toEqual([7]);
  });

  it('are set one way: `changePassword` beside `verifyCredentials`, never beside `password.setPassword`', () => {
    const base: UsersAdapter['accounts'] = {
      findById: () => Promise.resolve(undefined),
      loadAccess: () => Promise.resolve({ roles: [], permissions: [] })
    };
    const store = (accounts: UsersAdapter['accounts']) => () =>
      usersStores({ accounts, sessions: createMemoryKv() }, () => undefined);

    expect(
      store({
        ...base,
        changePassword: () => Promise.resolve(),
        password: { findByUsername: () => Promise.resolve(undefined) }
      })
    ).toThrow('accounts.changePassword is for a backend that keeps its own passwords');
    expect(
      store({
        ...base,
        verifyCredentials: () => Promise.resolve(undefined),
        changePassword: () => Promise.resolve(),
        password: { findByUsername: () => Promise.resolve(undefined), setPassword: () => Promise.resolve() }
      })
    ).toThrow('both');
  });
});

/**
 * Pages know an account that has not confirmed its address, and say so; an action for signed-in people refuses it — the
 * server says which it is (`confirming`) where it offers confirming one, and nowhere else.
 */
describe('an account whose address is not confirmed yet', () => {
  const grace: AccountRecord = { id: 9, username: 'grace', email: 'grace@example.com', active: true, verified: false };
  const signedIn = async (verification: boolean) => {
    const auth = createAuth({
      tokens: { keys: TEST_KEYS, issuer: 'https://acme.test' },
      secret: TEST_SECRET,
      users: {
        sessions: createMemoryKv(),
        accounts: {
          findById: () => Promise.resolve(grace),
          loadAccess: () => Promise.resolve({ roles: [], permissions: [] }),
          verifyCredentials: (username, password) =>
            Promise.resolve(username === 'grace' && password === 'right-pass-2026' ? grace : undefined),
          ...(verification
            ? {
                verification: {
                  setValidationToken: () => Promise.resolve(),
                  findByValidationToken: () => Promise.resolve(undefined),
                  setVerified: () => Promise.resolve()
                },
                mail: { send: () => Promise.resolve() }
              }
            : {})
        }
      }
    });
    const outcome = await auth.api.login({ username: 'grace', password: 'right-pass-2026' });
    if (!outcome.ok || !outcome.session) {
      throw new Error('not signed in');
    }

    return auth.ssrIdentityAdapters.getUser({
      hostname: 'acme.test',
      headers: { authorization: `Bearer ${outcome.session.token}` }
    });
  };

  it('is `confirming` where this server offers confirming it', async () => {
    expect(await signedIn(true)).toMatchObject({ id: 9, verified: false, confirming: true });
  });

  it('is nothing more where it offers none: there is no link to wait for', async () => {
    expect((await signedIn(false))?.confirming).toBeUndefined();
  });
});
