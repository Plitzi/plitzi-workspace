import { describe, expect, it } from 'vitest';

import { createAccountStore } from './accounts';
import { resolveTables } from './config';
import { hashPassword, verifyPassword } from '../identity/passwords';
import { createSealingKey, personalSealing } from '../sealing';

import type { Queryable } from './query';

/** Records what was asked, answers what it was told to. Enough to assert on the SQL, which is the whole risk here. */
const fakeDb = (answers: unknown[][] = []) => {
  const calls: { sql: string; params: unknown[] }[] = [];
  let next = 0;

  const db = {
    query: (sql: string, params: unknown[] = []) => {
      calls.push({ sql, params });

      return Promise.resolve([answers[next++] ?? [], []]);
    }
  };

  return { db: db as unknown as Queryable, calls };
};

const tables = resolveTables('plitzi_');

describe('createAccount', () => {
  it('keeps the terms an account was opened under, and when — and nothing for one opened without', async () => {
    const at = new Date('2026-10-31T12:00:00Z');
    const { db, calls } = fakeDb();
    const store = createAccountStore(db, tables);
    await store.createAccount?.({
      username: 'ada',
      email: 'ada@example.com',
      passwordHash: 'h',
      termsAccepted: { version: '2026-10-31', at }
    });
    await store.createAccount?.({ username: 'grace', email: 'grace@example.com', passwordHash: 'h' });

    expect(calls[0].sql).toContain('terms_version, terms_accepted_at');
    expect(calls[0].params.slice(5)).toEqual(['2026-10-31', at]);
    expect(calls[1].params.slice(5)).toEqual([null, null]);
  });
});

/** A store that seals a person's data keeps an index where a lookup reads, and the sealed value beside it. */
describe("a person's data, sealed", () => {
  const sealing = personalSealing(createSealingKey());

  it('is written as an index and a sealed value, never in the clear', async () => {
    const { db, calls } = fakeDb();
    await createAccountStore(db, tables, sealing).createAccount?.({
      username: 'Ada',
      email: 'Ada@Example.com',
      passwordHash: 'h'
    });

    const [username, email, usernameSealed, emailSealed] = calls[0].params as string[];
    expect(username).toBe(sealing.index('ada'));
    expect(email).toBe(sealing.index('ada@example.com'));
    expect(sealing.open(usernameSealed)).toBe('Ada');
    expect(sealing.open(emailSealed)).toBe('Ada@Example.com');
    expect(JSON.stringify(calls[0].params)).not.toContain('example.com');
  });

  it('is found by its index, whatever its case, and read back whole', async () => {
    const row = {
      id: 7,
      username: sealing.index('ada'),
      email: sealing.index('ada@example.com'),
      username_sealed: sealing.seal('Ada'),
      email_sealed: sealing.seal('ada@example.com'),
      password_hash: 'h',
      status: 'active',
      verified: 1
    };
    const { db, calls } = fakeDb([[row]]);
    const found = await createAccountStore(db, tables, sealing).findByEmail?.('ADA@example.com');

    expect(calls[0].params).toEqual([sealing.index('ada@example.com')]);
    expect(found).toMatchObject({ id: 7, username: 'Ada', email: 'ada@example.com' });
  });

  it('is searched for whole, never in part', async () => {
    const { db, calls } = fakeDb([[{ total: 0 }], []]);
    await createAccountStore(db, tables, sealing).listAccounts?.({ search: 'ada@example.com' });

    expect(calls[0].sql).toContain('a.email = ?');
    expect(calls[0].params).toEqual([sealing.index('ada@example.com'), sealing.index('ada@example.com')]);
  });
});

describe('clearSession', () => {
  it('clears by whichever half the caller holds', async () => {
    const { db, calls } = fakeDb();
    await createAccountStore(db, tables).clearSession({ refreshToken: 'r-1' });

    expect(calls).toHaveLength(1);
    expect(calls[0].sql).toContain('DELETE FROM `plitzi_session` WHERE refresh_token = ?');
    expect(calls[0].params).toEqual(['r-1']);
  });

  /**
   * The one that matters. A `WHERE` assembled from an empty condition list is a `WHERE` that matches every row, so
   * an empty target would sign out every account in the deployment — from an argument someone left off.
   */
  it('issues no statement at all for an empty target', async () => {
    const { db, calls } = fakeDb();
    await createAccountStore(db, tables).clearSession({});

    expect(calls).toHaveLength(0);
  });
});

describe('single-use tokens', () => {
  /**
   * The flows clear a reset token by setting it to `''`. Stored as an empty string it is a value that MATCHES, and
   * a reset link carrying no token would then resolve to whichever account was cleared first.
   */
  it('stores a cleared reset token as NULL', async () => {
    const { db, calls } = fakeDb();
    await createAccountStore(db, tables).setResetToken?.(7, '');

    expect(calls[0].params).toEqual([null, 7]);
  });

  it('never looks an account up by a blank token', async () => {
    const { db, calls } = fakeDb();
    const store = createAccountStore(db, tables);

    expect(await store.findByResetToken?.('  ')).toBeUndefined();
    expect(await store.findByValidationToken?.('')).toBeUndefined();
    expect(calls).toHaveLength(0);
  });
});

describe('findAccountByToken', () => {
  it('refuses a session held by a suspended account', async () => {
    const { db, calls } = fakeDb([[]]);
    const actor = await createAccountStore(db, tables).findAccountByToken('t-1');

    expect(actor).toBeUndefined();
    expect(calls[0].sql).toMatch(/a\.status = 'active'/);
  });

  it('reports the roles and permissions the account holds globally', async () => {
    const { db } = fakeDb([
      [
        {
          id: 3,
          username: 'ada',
          email: 'ada@example.test',
          password_hash: null,
          status: 'active',
          verified: 1,
          session_expires_at: 1800000000
        }
      ],
      [
        { role: 'editor', permission: 'spaceUpdate' },
        { role: 'editor', permission: 'spaceRead' }
      ]
    ]);

    expect(await createAccountStore(db, tables).findAccountByToken('t-1')).toEqual({
      id: 3,
      username: 'ada',
      email: 'ada@example.test',
      verified: true,
      roles: ['editor'],
      permissions: ['spaceUpdate', 'spaceRead'],
      token: 't-1',
      expiresAt: 1800000000
    });
  });
});

describe('findByRefreshToken', () => {
  /** `refreshExpiresAt` comes off the row: renewal honours it over the token's own expiry. */
  it('carries refreshExpiresAt on the record', async () => {
    const { db } = fakeDb([
      [
        {
          id: 1,
          username: 'ada',
          email: 'ada@example.test',
          password_hash: 'scrypt$a$b',
          status: 'active',
          verified: 1,
          refresh_expires_at: 999
        }
      ]
    ]);

    expect(await createAccountStore(db, tables).findByRefreshToken?.('r-1')).toMatchObject({ refreshExpiresAt: 999 });
  });
});

describe('passwords', () => {
  it('round-trips, and refuses anything else', async () => {
    const stored = await hashPassword('correct horse');

    expect(await verifyPassword('correct horse', stored)).toBe(true);
    expect(await verifyPassword('wrong horse', stored)).toBe(false);
    expect(await verifyPassword('correct horse', 'bcrypt$a$b')).toBe(false);
    expect(await verifyPassword('correct horse', 'nonsense')).toBe(false);
  });

  it('salts, so two accounts with one password do not share a hash', async () => {
    expect(await hashPassword('same')).not.toBe(await hashPassword('same'));
  });
});

describe('saveSession', () => {
  const session = { token: 'a-2', expiresAt: 200, refreshToken: 'r-2', refreshExpiresAt: 900 };

  it('inserts a row for a fresh sign-in, recording the device', async () => {
    const { db, calls } = fakeDb();
    await createAccountStore(db, tables).saveSession(1, session, { client: { userAgent: 'Firefox' } });

    expect(calls[0].sql).toContain('INSERT INTO `plitzi_session`');
    expect(calls[0].params).toContain('Firefox');
  });

  /**
   * A renewal must REPLACE the session it names. Inserting instead grows a row per refresh: a device list that
   * fills with ghosts of one browser, and a revoked session that survives because the row meant to overwrite it
   * is still there.
   */
  it('updates the named row on a renewal instead of adding one', async () => {
    const { db, calls } = fakeDb();
    await createAccountStore(db, tables).saveSession(1, session, { replaces: { refreshToken: 'r-1' } });

    expect(calls[0].sql).toContain('UPDATE `plitzi_session`');
    expect(calls[0].sql).toContain('WHERE refresh_token = ? AND account_id = ?');
    expect(calls[0].params.slice(-2)).toEqual(['r-1', 1]);
  });

  it('scopes the replace to the account, so one account cannot rotate another\u2019s session', async () => {
    const { db, calls } = fakeDb();
    await createAccountStore(db, tables).saveSession(7, session, { replaces: { accessToken: 'a-1' } });

    expect(calls[0].sql).toContain('WHERE token = ? AND account_id = ?');
    expect(calls[0].params.slice(-2)).toEqual(['a-1', 7]);
  });

  it('truncates an absurd user agent rather than failing the sign-in', async () => {
    const { db, calls } = fakeDb();
    await createAccountStore(db, tables).saveSession(1, session, { client: { userAgent: 'x'.repeat(4000) } });

    expect((calls[0].params[5] as string).length).toBe(255);
  });

  /** A browser is named by its user agent; an application by what it registered as — the CLI, the desktop app. */
  it('records the application holding it, when it is not a browser', async () => {
    const { db, calls } = fakeDb();
    await createAccountStore(db, tables).saveSession(1, session, {
      client: { ip: '203.0.113.7', app: { name: 'Plitzi CLI on dev-laptop', softwareId: 'plitzi-cli' } }
    });

    expect(calls[0].sql).toContain('app_name, app_id, host');
    expect(calls[0].params.slice(-4)).toEqual(['203.0.113.7', 'Plitzi CLI on dev-laptop', 'plitzi-cli', null]);
  });

  /** Where it was signed in: what a site's sign-out everywhere ends, and a device list says. */
  it('records the host it was signed in on', async () => {
    const { db, calls } = fakeDb();
    await createAccountStore(db, tables).saveSession(1, session, { client: { host: 'acme.plitzi.app' } });

    expect(calls[0].params.at(-1)).toBe('acme.plitzi.app');
  });
});

describe('clearing a site’s sessions', () => {
  it('ends the account’s sessions on that host alone — never every one of its, nor every one there', async () => {
    const { db, calls } = fakeDb();
    const store = createAccountStore(db, tables);
    await store.clearSession({ userId: 7, host: 'acme.plitzi.app' });
    await store.clearSession({ host: 'acme.plitzi.app' });

    expect(calls).toHaveLength(1);
    expect(calls[0].sql).toContain('account_id = ? AND host = ?');
    expect(calls[0].params).toEqual([7, 'acme.plitzi.app']);
  });
});

describe('when a session was last used', () => {
  const row = (lastActiveAt: number | null) => [
    {
      id: 3,
      username: 'ada',
      email: 'ada@example.test',
      password_hash: null,
      status: 'active',
      verified: 1,
      session_id: 41,
      session_expires_at: 1800000000,
      session_last_active_at: lastActiveAt
    }
  ];

  it('is recorded on the lookup the request already makes, once it is due', async () => {
    const { db, calls } = fakeDb([row(null), []]);
    await createAccountStore(db, tables).findAccountByToken('t-1');

    const touch = calls.find(call => call.sql.startsWith('UPDATE `plitzi_session` SET last_active_at'));
    expect(touch?.params[1]).toBe(41);
  });

  /** Recording it on every request would be a write on the hottest read there is. */
  it('is not written again within its resolution', async () => {
    const { db, calls } = fakeDb([row(Math.floor(Date.now() / 1000) - 10), []]);
    await createAccountStore(db, tables).findAccountByToken('t-1');

    expect(calls.some(call => call.sql.includes('last_active_at = ?'))).toBe(false);
  });
});
