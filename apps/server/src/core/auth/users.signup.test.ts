import { describe, expect, it, vi } from 'vitest';

import { usersStores } from './users';

import type { UsersAdapter } from './users';

const accounts = (signup: NonNullable<UsersAdapter['accounts']['signup']>): UsersAdapter => ({
  accounts: {
    findById: vi.fn(),
    loadAccess: vi.fn(),
    verifyCredentials: vi.fn(),
    signup
  }
});

/** One way of making accounts: its hash kept by the store, or the password a backend keeps itself — never both, never none. */
describe('the accounts’ sign-up', () => {
  it('is served with register alone, for a backend that keeps its own passwords', () => {
    const { adapters } = usersStores(accounts({ register: vi.fn() }), () => undefined);

    expect(adapters.registerAccount).toBeDefined();
    expect(adapters.createAccount).toBeUndefined();
  });

  it('is refused with both ways, or with neither, saying which is for what', () => {
    expect(() => usersStores(accounts({ register: vi.fn(), createAccount: vi.fn() }), () => undefined)).toThrow(
      'accounts.signup gives both createAccount and register: one'
    );
    expect(() => usersStores(accounts({ refused: vi.fn() }), () => undefined)).toThrow(
      'gives neither createAccount nor register'
    );
  });
});
