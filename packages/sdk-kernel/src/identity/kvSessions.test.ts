import { afterEach, describe, expect, it, vi } from 'vitest';

import { createKvSessions } from './kvSessions';
import { createMemorySessionKv as memoryKv } from './memoryKv';

import type { AccountRecord } from './accounts';
import type { SessionAccounts } from './kvSessions';

const ADA: AccountRecord = { id: 1, username: 'ada', email: 'ada@example.com', active: true, verified: true };
const GRACE: AccountRecord = { id: 2, username: 'grace', email: 'grace@example.com', active: true, verified: false };

/** Accounts as a backend answers them: who each is, and their access — changed by a test as a backend's would be. */
const backend = () => {
  const rows = new Map<number, AccountRecord>([
    [ADA.id, ADA],
    [GRACE.id, GRACE]
  ]);
  const roles = new Map<number, string[]>([
    [ADA.id, ['owner']],
    [GRACE.id, []]
  ]);
  // The roles each holds in a tenant, by slug, when the backend keeps them with the account.
  const tenants = new Map<number, Record<string, string[]>>();
  const accounts: SessionAccounts = {
    findById: vi.fn((id: number) => Promise.resolve(rows.get(id))),
    loadAccess: vi.fn((id: number) => {
      const held = tenants.get(id);

      return Promise.resolve({
        roles: roles.get(id) ?? [],
        permissions: (roles.get(id) ?? []).map(role => `${role}:all`),
        ...(held ? { tenants: held } : {})
      });
    })
  };

  return { accounts, rows, roles, tenants };
};

const inSeconds = (seconds: number): number => Math.floor(Date.now() / 1000) + seconds;

const pair = (name: string, accessSeconds = 900, refreshSeconds = 86_400) => ({
  token: `access-${name}`,
  expiresAt: inSeconds(accessSeconds),
  refreshToken: `refresh-${name}`,
  refreshExpiresAt: inSeconds(refreshSeconds)
});

afterEach(() => {
  vi.useRealTimers();
});

describe('sessions kept in a key-value store', () => {
  it('keeps an account’s list to its live sessions', async () => {
    vi.useFakeTimers();
    const kv = memoryKv();
    const sessions = createKvSessions(kv, backend().accounts);
    await sessions.saveSession(ADA.id, pair('a', 60, 60));
    vi.advanceTimersByTime(61_000);
    await sessions.saveSession(ADA.id, pair('b'));

    expect(JSON.parse((await kv.get('plitzi:sessions:account:1')) ?? '[]')).toEqual([2]);
  });

  it('answers who a token is from the session alone, as the accounts said when it was made', async () => {
    const { accounts, roles } = backend();
    const sessions = createKvSessions(memoryKv(), accounts);
    const first = pair('a');
    await sessions.saveSession(ADA.id, first);
    roles.set(ADA.id, []);

    expect(await sessions.findAccountByToken(first.token)).toEqual({
      id: 1,
      username: 'ada',
      email: 'ada@example.com',
      verified: true,
      roles: ['owner'],
      permissions: ['owner:all'],
      token: first.token,
      expiresAt: first.expiresAt
    });
    // A page asks the store, never the accounts: they were read once, as the session was made.
    expect(accounts.findById).toHaveBeenCalledTimes(1);
    expect(await sessions.findAccountByToken('access-nobody')).toBeUndefined();
  });

  it('keeps the roles the accounts say the person holds in each tenant, and tells the live sessions when they change', async () => {
    const { accounts, tenants } = backend();
    const sessions = createKvSessions(memoryKv(), accounts);
    tenants.set(ADA.id, { lola: ['owner'] });
    await sessions.saveSession(ADA.id, pair('a'));
    await sessions.saveSession(GRACE.id, pair('g'));

    expect(await sessions.findAccountByToken('access-a')).toMatchObject({ tenants: { lola: ['owner'] } });
    expect(await sessions.findAccountByToken('access-g')).not.toHaveProperty('tenants');

    tenants.set(ADA.id, { lola: ['staff'], north: ['owner'] });
    await sessions.refreshAccount(ADA.id);
    expect(await sessions.findAccountByToken('access-a')).toMatchObject({
      tenants: { lola: ['staff'], north: ['owner'] }
    });
  });

  it('keeps no credential as it is: a key holds a digest, never the token', async () => {
    const kv = memoryKv();
    await createKvSessions(kv, backend().accounts).saveSession(ADA.id, pair('a'));

    const stored = await Promise.all(kv.keys().map(key => kv.get(key)));
    expect([...kv.keys(), ...stored].join('\n')).not.toMatch(/access-a|refresh-a/);
  });

  it('renews: the account as the accounts answer now, the session it replaces gone and its start kept', async () => {
    const { accounts, roles } = backend();
    const sessions = createKvSessions(memoryKv(), accounts);
    const first = pair('a');
    await sessions.saveSession(ADA.id, first, { client: { host: 'lola.localhost' } });
    const renewing = await sessions.findByRefreshToken(first.refreshToken);
    expect(renewing).toMatchObject({ id: 1, active: true, refreshExpiresAt: first.refreshExpiresAt });

    roles.set(ADA.id, ['staff']);
    const second = pair('b');
    await sessions.saveSession(ADA.id, second, { replaces: { refreshToken: first.refreshToken } });

    expect(await sessions.findAccountByToken(first.token)).toBeUndefined();
    expect(await sessions.findByRefreshToken(first.refreshToken)).toBeUndefined();
    expect(await sessions.findAccountByToken(second.token)).toMatchObject({ roles: ['staff'] });
    expect((await sessions.findByRefreshToken(second.refreshToken))?.sessionStartedAt).toBe(renewing?.sessionStartedAt);
    expect(await sessions.listSessions(ADA.id)).toHaveLength(1);
  });

  it('renews no account the accounts no longer answer for, nor one made inactive', async () => {
    const { accounts, rows } = backend();
    const sessions = createKvSessions(memoryKv(), accounts);
    await sessions.saveSession(ADA.id, pair('a'));
    await sessions.saveSession(GRACE.id, pair('g'));
    rows.delete(ADA.id);
    rows.set(GRACE.id, { ...GRACE, active: false });

    expect(await sessions.findByRefreshToken('refresh-a')).toBeUndefined();
    expect(await sessions.findByRefreshToken('refresh-g')).toMatchObject({ id: 2, active: false });
    await expect(sessions.saveSession(ADA.id, pair('again'))).rejects.toThrow(
      'The accounts answer for no account 1: no session is kept for it'
    );
  });

  it('signs out by either half of the pair, by account, and by account on one host', async () => {
    const sessions = createKvSessions(memoryKv(), backend().accounts);
    await sessions.saveSession(ADA.id, pair('a'), { client: { host: 'lola.localhost' } });
    await sessions.saveSession(ADA.id, pair('b'), { client: { host: 'north.localhost' } });
    await sessions.saveSession(ADA.id, pair('c'), { client: { host: 'Lola.localhost' } });
    await sessions.saveSession(GRACE.id, pair('g'));

    await sessions.clearSession({ refreshToken: 'refresh-b' });
    expect(await sessions.findAccountByToken('access-b')).toBeUndefined();

    await sessions.clearSession({ userId: ADA.id, host: 'LOLA.localhost' });
    expect(await sessions.listSessions(ADA.id)).toEqual([]);
    expect(await sessions.findAccountByToken('access-g')).toBeDefined();

    await sessions.clearSession({ userId: GRACE.id });
    expect(await sessions.findAccountByToken('access-g')).toBeUndefined();
  });

  it('lists an account’s devices, saying which one asks, and revokes one of its own alone', async () => {
    const sessions = createKvSessions(memoryKv(), backend().accounts);
    await sessions.saveSession(ADA.id, pair('a'), { client: { userAgent: 'Firefox', ip: '10.0.0.1' } });
    await sessions.saveSession(ADA.id, pair('b'), { client: { app: { name: 'Plitzi CLI on dev-laptop' } } });
    await sessions.saveSession(GRACE.id, pair('g'));

    const listed = await sessions.listSessions(ADA.id, 'access-b');
    expect(listed.map(({ userAgent, app, current }) => ({ userAgent, app, current }))).toEqual([
      { userAgent: 'Firefox', app: undefined, current: false },
      { userAgent: undefined, app: { name: 'Plitzi CLI on dev-laptop' }, current: true }
    ]);

    const [firefox] = listed;
    const [graces] = await sessions.listSessions(GRACE.id);
    expect(await sessions.revokeSession(ADA.id, graces.id)).toBe(false);
    expect(await sessions.revokeSession(ADA.id, firefox.id)).toBe(true);
    expect(await sessions.findAccountByToken('access-a')).toBeUndefined();
  });

  it('ends every other session of the account, and counts them', async () => {
    const sessions = createKvSessions(memoryKv(), backend().accounts);
    await Promise.all(['a', 'b', 'c'].map(name => sessions.saveSession(ADA.id, pair(name))));

    expect(await sessions.revokeOtherSessions(ADA.id, 'access-b')).toBe(2);
    expect((await sessions.listSessions(ADA.id, 'access-b')).map(({ current }) => current)).toEqual([true]);
  });

  it('lets a session lapse with its credentials: the access token first, then the rest with the refresh', async () => {
    vi.useFakeTimers();
    const kv = memoryKv();
    const sessions = createKvSessions(kv, backend().accounts);
    await sessions.saveSession(ADA.id, pair('a', 60, 600));

    vi.advanceTimersByTime(61_000);
    expect(await sessions.findAccountByToken('access-a')).toBeUndefined();
    expect(await sessions.findByRefreshToken('refresh-a')).toBeDefined();

    vi.advanceTimersByTime(600_000);
    expect(await sessions.findByRefreshToken('refresh-a')).toBeUndefined();
    expect(kv.keys().filter(key => !key.endsWith(':next') && !key.includes(':account:'))).toEqual([]);
  });

  it('ends an account’s sessions at once, and tells the live ones who they are now', async () => {
    const { accounts, roles, rows } = backend();
    const sessions = createKvSessions(memoryKv(), accounts);
    await sessions.saveSession(ADA.id, pair('a'));
    await sessions.saveSession(ADA.id, pair('b'));
    await sessions.saveSession(GRACE.id, pair('g'));

    roles.set(ADA.id, ['staff']);
    expect(await sessions.refreshAccount(ADA.id)).toEqual({ refreshed: 2, ended: 0 });
    expect(await sessions.findAccountByToken('access-b')).toMatchObject({
      roles: ['staff'],
      permissions: ['staff:all']
    });

    rows.set(ADA.id, { ...ADA, active: false });
    expect(await sessions.refreshAccount(ADA.id)).toEqual({ refreshed: 0, ended: 2 });
    expect(await sessions.findAccountByToken('access-a')).toBeUndefined();

    expect(await sessions.endAccount(GRACE.id)).toBe(1);
    expect(await sessions.findAccountByToken('access-g')).toBeUndefined();
    expect(await sessions.endAccount(GRACE.id)).toBe(0);
  });
});
