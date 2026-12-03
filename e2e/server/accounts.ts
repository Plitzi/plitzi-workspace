import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

import { createMemorySessionKv } from '@plitzi/sdk-kernel/identity';

import type { AccountRecord } from '@plitzi/sdk-kernel/identity';
import type { UsersAdapter } from '@plitzi/sdk-server/auth';

/** An account store, in memory, owned by the suite.
 *
 *  Real hashing rather than a string compare: a flow test that signs in against a fake credential check proves the
 *  form submitted, not that anybody was authenticated. Everything else here is the smallest thing the server needs
 *  — it looks accounts up through these functions and never learns where they came from. */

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

  return timingSafeEqual(expected, scryptSync(password, salt, expected.length));
};

export const CREDENTIALS = {
  editor: { username: 'ada', password: 'password', email: 'ada@example.test' },
  viewer: { username: 'grace', password: 'password', email: 'grace@example.test' }
};

/** Two accounts with different access, so a spec can tell "signed in" from "signed in as somebody who may edit". */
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

/** Who the suite's people are; their sessions are the server's, kept in memory beside them. */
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

