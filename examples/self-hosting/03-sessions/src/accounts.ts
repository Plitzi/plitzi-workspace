import { scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';

import { createMemorySessionKv } from '@plitzi/sdk-kernel/identity';

import type { AccountRecord } from '@plitzi/sdk-kernel/identity';
import type { UsersAdapter } from '@plitzi/sdk-server/auth';

/**
 * An account store, in memory.
 *
 * This is the part that is yours. A real deployment reads rows from Postgres, MySQL, Mongo or an identity service;
 * what the server needs from any of them is the handful of functions below, and it never learns which you chose.
 * Everything else — how a session travels, when it renews, what a 401 means — is the server's, already decided.
 */

const hash = (password: string): string => {
  const salt = randomBytes(16).toString('hex');

  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
};

const verify = (password: string, stored: string): boolean => {
  const [salt, digest] = stored.split(':');
  if (!salt || !digest) {
    return false;
  }

  const expected = Buffer.from(digest, 'hex');
  const actual = scryptSync(password, salt, expected.length);

  return timingSafeEqual(expected, actual);
};

// Two accounts, so the example can show the difference between "signed in" and "signed in as somebody who may edit".
const rows: AccountRecord[] = [
  {
    id: 1,
    username: 'ada',
    email: 'ada@example.test',
    active: true,
    verified: true,
    passwordHash: hash('password')
  },
  {
    id: 2,
    username: 'grace',
    email: 'grace@example.test',
    active: true,
    verified: true,
    passwordHash: hash('password')
  }
];

const ACCESS: Record<number, { roles: string[]; permissions: string[] }> = {
  1: { roles: ['editor'], permissions: ['spaceUpdate'] },
  2: { roles: ['viewer'], permissions: [] }
};

const find = (predicate: (row: AccountRecord) => boolean): AccountRecord | undefined => rows.find(predicate);

/**
 * Who your people are: three questions, and nothing about their sessions — those are the server's (`sessions`, here in
 * this process's memory, so a restart signs everybody out; any key-value store keeps them for good).
 */
export const users: UsersAdapter = {
  accounts: {
    findById: id => Promise.resolve(find(row => row.id === id)),
    loadAccess: userId => Promise.resolve(ACCESS[userId] ?? { roles: [], permissions: [] }),
    password: {
      findByUsername: username => Promise.resolve(find(row => row.username === username)),
      // Its own hashes, checked its own way.
      verify: (password, stored) => Promise.resolve(verify(password, stored))
    }
  },
  sessions: createMemorySessionKv()
};

