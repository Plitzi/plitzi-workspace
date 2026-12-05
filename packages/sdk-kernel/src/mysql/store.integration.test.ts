import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createSealingKey, personalSealing } from '../sealing';
import { resolveTables, tableNames } from './config';
import { dropColumn } from './ddl';
import { createPool } from './pool';
import { execute, selectRows } from './query';
import { dropSchema, migrate } from './schema';
import { createMysqlStore, mysqlSchemaStatements } from './store';
import { reportedSchemas } from '../schemas/registry';
import { dropTablesOfGoneRuns, dropTablesOfThisRun } from '../testing/goneRuns';
import { runName } from '../testing/runNames';

import type { MysqlStore } from './store';
import type { Pool } from 'mysql2/promise';

/**
 * The half that only a real database can answer.
 *
 * Everything about this module that can go wrong quietly goes wrong in SQL: adopting somebody else's table because
 * `CREATE TABLE IF NOT EXISTS` said nothing, dropping a table that was never ours, a migration that cannot be run
 * twice. None of that is visible from a fake driver, so this talks to MySQL — and skips itself, loudly, when there
 * is not one, rather than failing a suite on a machine that never claimed to have a database.
 */

const CONFIG = {
  host: process.env.MYSQL_HOST ?? '127.0.0.1',
  port: Number(process.env.MYSQL_PORT ?? 33006),
  user: process.env.MYSQL_USER ?? 'user',
  password: process.env.MYSQL_PASSWORD ?? 'password'
};

const DATABASE = process.env.MYSQL_TEST_DATABASE ?? 'plitzi_example';
/**
 * Every name this file makes is this run's (`runName`): two runs at once — another session, the workspace's suite
 * beside a package's — dropped each other's schema mid-test. `BARE` stands for no prefix at all, as a database of its
 * own would have it: `${BARE}role` is the unrelated `role` a customer's database already holds.
 */
const BASE = 'itest_auth';
const BARE = `${runName(BASE)}_`;
const PREFIX = `${BARE}store_`;
const OTHER = `${BARE}other_`;
const CLASH = `${BARE}clash_`;

/**
 * Creates the database if it is not there, which is what makes this self-sufficient: a purge, a fresh checkout or
 * a colleague's laptop all reach the same starting point. Skips — rather than fails — when there is no MySQL at
 * all, or when the user is not allowed to make one.
 */
const reachable = async (): Promise<boolean> => {
  try {
    // The connection alone: a store that migrates nothing refuses a database behind its version — every fresh one.
    const pool = await createPool({ ...CONFIG, database: DATABASE, tablePrefix: PREFIX, ensureDatabase: true });
    await selectRows(pool, 'SELECT 1');
    await pool.end();

    return true;
  } catch {
    return false;
  }
};

const available = await reachable();

/** Everything in the database right now, so a test can prove it left the rest of it alone. */
const allTables = async (pool: Pool): Promise<string[]> => {
  const rows = await selectRows<{ name: string }>(
    pool,
    'SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() ORDER BY TABLE_NAME'
  );

  return rows.map(row => row.name);
};

/**
 * Each test installs or drops the whole schema — a few dozen DDL statements against a real server. Held to the default
 * 5 s, one timed out when the machine was busy (the rest of the suite running beside it) with nothing wrong.
 */
const SCHEMA_TEST_TIMEOUT = 30_000;

describe.skipIf(!available)('the MySQL store, against a real database', { timeout: SCHEMA_TEST_TIMEOUT }, () => {
  let store: MysqlStore;

  beforeAll(async () => {
    store = await createMysqlStore({
      ...CONFIG,
      database: DATABASE,
      tablePrefix: PREFIX,
      ensureDatabase: true,
      // The flows that mail are offered only with something that sends it: an address change among them.
      mail: { send: () => Promise.resolve() }
    });
    const gone = await dropTablesOfGoneRuns(store.pool, BASE);
    if (gone.length > 0) {
      console.log(`[itest] dropped what runs killed before their end left: ${gone.join(', ')}`);
    }
  }, SCHEMA_TEST_TIMEOUT);

  afterAll(async () => {
    await dropTablesOfThisRun(store.pool, BASE);
    await store.close();
  }, SCHEMA_TEST_TIMEOUT);

  describe('migrating', () => {
    it('creates every table it needs and reports the version', async () => {
      expect(await migrate(store.pool, resolveTables(PREFIX), { prefix: PREFIX })).toBe(store.schemaVersion);

      const present = await allTables(store.pool);
      for (const name of Object.values(tableNames(PREFIX))) {
        expect(present).toContain(name);
      }
    });

    /** Every boot runs it. The second one must be free, not an error. */
    it('runs twice with nothing to do the second time', async () => {
      expect(await migrate(store.pool, resolveTables(PREFIX), { prefix: PREFIX })).toBe(store.schemaVersion);
      expect(await migrate(store.pool, resolveTables(PREFIX), { prefix: PREFIX })).toBe(store.schemaVersion);
    });

    /**
     * A migration holds one connection for its lock, and asked the pool for another while it held it: a pool of one
     * hung on the first store, and as many stores opening at once as the pool had connections (a space's environments)
     * hung all of them.
     */
    it('opens on a pool of one connection, four stores at once', async () => {
      const lone = await createPool({ ...CONFIG, database: DATABASE, tablePrefix: '', connectionLimit: 1 });
      try {
        const prefixes = ['a', 'b', 'c', 'd'].map(name => `${BARE}lone_${name}_`);
        const stores = await Promise.all(prefixes.map(prefix => createMysqlStore({ pool: lone, tablePrefix: prefix })));

        expect(stores.map(opened => opened.schemaVersion)).toEqual(prefixes.map(() => store.schemaVersion));
      } finally {
        await lone.end();
      }
    });

    /**
     * The database is ahead of the code: an older process started against a schema a newer one migrated. Letting
     * it run would have it read and write rows shaped by rules it does not have.
     */
    /**
     * The code rolled back after a release migrated: a database ahead of this build, whose later steps only added. The
     * older build runs against it — a rollback is a deploy, not a restore.
     */
    it('runs against a database a newer build migrated, where nothing since breaks what it reads', async () => {
      const tables = resolveTables(PREFIX);
      await execute(
        store.pool,
        `UPDATE ${tables.schemaVersion} SET version = ?, readable_from = 0 WHERE component = 'sdk-server-auth'`,
        [store.schemaVersion + 5]
      );

      expect(await migrate(store.pool, tables, { prefix: PREFIX })).toBe(store.schemaVersion + 5);

      await execute(store.pool, `UPDATE ${tables.schemaVersion} SET version = ? WHERE component = 'sdk-server-auth'`, [
        store.schemaVersion
      ]);
    });

    /** A newer build's step broke what this one reads: running would read and write rows by rules it does not have. */
    it('refuses a database a newer build broke for it, naming the restore', async () => {
      const tables = resolveTables(PREFIX);
      await execute(
        store.pool,
        `UPDATE ${tables.schemaVersion} SET version = ?, readable_from = ? WHERE component = 'sdk-server-auth'`,
        [store.schemaVersion + 5, store.schemaVersion + 3]
      );

      await expect(migrate(store.pool, tables, { prefix: PREFIX })).rejects.toThrow(
        /may not run against.*restore the database/
      );

      await execute(
        store.pool,
        `UPDATE ${tables.schemaVersion} SET version = ?, readable_from = 0 WHERE component = 'sdk-server-auth'`,
        [store.schemaVersion]
      );
    });
  });

  /**
   * What a deployment that upgrades the package meets: its database a few versions behind. Migrated as the store opens,
   * or — its DDL its own tool's to apply — refused, naming the version to apply from; never an "Unknown column" on the
   * first request that reads what the new code expects.
   */
  describe('upgrading a database a release behind', () => {
    const UPGRADE = `${BARE}upgrade_`;
    const upgradeTables = resolveTables(UPGRADE);

    /** A database left at version 5, as one a release before terms were recorded: their columns not there yet. */
    const atVersionFive = async (): Promise<void> => {
      await dropSchema(store.pool, upgradeTables, { prefix: UPGRADE, force: true });
      await migrate(store.pool, upgradeTables, { prefix: UPGRADE });
      for (const statement of [
        ...dropColumn(`${UPGRADE}account`, 'terms_version'),
        ...dropColumn(`${UPGRADE}account`, 'terms_accepted_at')
      ]) {
        await execute(store.pool, statement);
      }
      await execute(
        store.pool,
        `UPDATE ${upgradeTables.schemaVersion} SET version = 5 WHERE component = 'sdk-server-auth'`
      );
    };

    const termsColumns = async (): Promise<string[]> =>
      (
        await selectRows<{ name: string }>(
          store.pool,
          `SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME LIKE 'terms_%' ORDER BY COLUMN_NAME`,
          [`${UPGRADE}account`]
        )
      ).map(row => row.name);

    it('is brought to this build as the store opens, and says so', async () => {
      await atVersionFive();
      const upgraded = await createMysqlStore({ pool: store.pool, tablePrefix: UPGRADE });

      expect(upgraded.schemaVersion).toBe(store.schemaVersion);
      expect(await termsColumns()).toEqual(['terms_accepted_at', 'terms_version']);
      expect(reportedSchemas().find(schema => schema.component === 'sdk-server-auth')).toMatchObject({
        version: store.schemaVersion,
        latest: store.schemaVersion
      });
    });

    it('is refused by a store that migrates nothing, naming the version to apply from', async () => {
      await atVersionFive();

      await expect(createMysqlStore({ pool: store.pool, tablePrefix: UPGRADE, autoMigrate: false })).rejects.toThrow(
        `is at version 5 and this build needs ${String(store.schemaVersion)}. Apply mysqlSchemaStatements('${UPGRADE}', 5)`
      );
    });

    it('opens once the statements it named are applied by hand — each safe to apply again', async () => {
      await atVersionFive();
      for (const statement of [...mysqlSchemaStatements(UPGRADE, 5), ...mysqlSchemaStatements(UPGRADE, 5)]) {
        await execute(store.pool, statement);
      }

      const opened = await createMysqlStore({ pool: store.pool, tablePrefix: UPGRADE, autoMigrate: false });

      expect(opened.schemaVersion).toBe(store.schemaVersion);
      expect(await termsColumns()).toEqual(['terms_accepted_at', 'terms_version']);
    });

    // A version table an earlier kernel made, before builds said which of them may read it.
    it('reads a version table from before builds said who may read it, and gives it the column as it migrates', async () => {
      await dropSchema(store.pool, upgradeTables, { prefix: UPGRADE, force: true });
      await migrate(store.pool, upgradeTables, { prefix: UPGRADE });
      await execute(store.pool, `ALTER TABLE ${upgradeTables.schemaVersion} DROP COLUMN readable_from`);

      // Read as it is by a store that migrates nothing — the deployment's tool has not given it the column yet.
      await expect(
        createMysqlStore({ pool: store.pool, tablePrefix: UPGRADE, autoMigrate: false })
      ).resolves.toBeDefined();

      await createMysqlStore({ pool: store.pool, tablePrefix: UPGRADE });
      const columns = await selectRows<{ name: string }>(
        store.pool,
        `SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS
          WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = 'readable_from'`,
        [`${UPGRADE}schema_version`]
      );
      expect(columns).toHaveLength(1);
    });

    it('is made whole from nothing by the statements alone, as a deployment applying its own DDL makes it', async () => {
      await dropSchema(store.pool, upgradeTables, { prefix: UPGRADE, force: true });
      for (const statement of mysqlSchemaStatements(UPGRADE)) {
        await execute(store.pool, statement);
      }

      const opened = await createMysqlStore({ pool: store.pool, tablePrefix: UPGRADE, autoMigrate: false });

      expect(opened.schemaVersion).toBe(store.schemaVersion);
      // And a store that migrates finds it its own: no "tables not created by this schema".
      await expect(createMysqlStore({ pool: store.pool, tablePrefix: UPGRADE })).resolves.toBeDefined();
      await dropSchema(store.pool, upgradeTables, { prefix: UPGRADE, force: true });
    });
  });

  describe('sharing a database with tables that are not ours', () => {
    /**
     * With a prefix chosen, an unrelated `role` is simply not one of our names — which is the point of making
     * `tablePrefix` required. The guard stays for the case that actually is dangerous.
     */
    it('ignores an unrelated table whose name only collides without a prefix', async () => {
      await dropSchema(store.pool, resolveTables(PREFIX), { prefix: PREFIX, force: true });
      await execute(store.pool, `CREATE TABLE \`${BARE}role\` (\`id\` INT PRIMARY KEY, \`unrelated\` VARCHAR(10))`);

      await migrate(store.pool, resolveTables(PREFIX), { prefix: PREFIX });

      const present = await allTables(store.pool);
      expect(present).toContain(`${PREFIX}role`);
      expect(present).toContain(`${BARE}role`);
    });

    /** And a real collision — a prefixed name this schema did not create — is still refused, naming the fix. */
    it('refuses to adopt a prefixed table it did not create', async () => {
      await execute(store.pool, `CREATE TABLE \`${CLASH}role\` (\`id\` INT PRIMARY KEY)`);

      const tables = resolveTables(CLASH);
      await expect(migrate(store.pool, tables, { prefix: CLASH })).rejects.toThrow(/already has tables named/);
      await expect(migrate(store.pool, tables, { prefix: CLASH })).rejects.toThrow(/tablePrefix/);

      await execute(store.pool, `DROP TABLE \`${CLASH}role\``);
    });

    it('installs under a second prefix beside the first, and leaves it alone on the way out', async () => {
      const other = await createMysqlStore({ ...CONFIG, database: DATABASE, tablePrefix: OTHER });

      expect(await allTables(other.pool)).toContain(`${OTHER}account`);
      expect(await allTables(other.pool)).toContain(`${PREFIX}account`);

      const dropped = await other.uninstall();

      expect(dropped.every(name => name.startsWith(OTHER))).toBe(true);
      expect(await allTables(other.pool)).toContain(`${PREFIX}account`);
      expect(await allTables(other.pool)).toContain(`${BARE}role`);

      await other.close();
      await execute(store.pool, `DROP TABLE IF EXISTS \`${BARE}role\``);
    });
  });

  describe('uninstalling', () => {
    it('drops only its own tables, in an order the foreign keys allow', async () => {
      await migrate(store.pool, resolveTables(PREFIX), { prefix: PREFIX });
      await execute(store.pool, `CREATE TABLE \`${BARE}unrelated_role\` (\`id\` INT PRIMARY KEY)`);

      const dropped = await dropSchema(store.pool, resolveTables(PREFIX), { prefix: PREFIX });
      const remaining = await allTables(store.pool);

      expect(dropped.sort()).toEqual(Object.values(tableNames(PREFIX)).sort());
      expect(remaining).toContain(`${BARE}unrelated_role`);
      for (const name of Object.values(tableNames(PREFIX))) {
        expect(remaining).not.toContain(name);
      }
    });

    it('is a no-op on a database it was never installed into', async () => {
      expect(await dropSchema(store.pool, resolveTables(PREFIX), { prefix: PREFIX })).toEqual([]);
    });

    /** Without this, a typo in `tablePrefix` turns uninstall into a tool that deletes somebody else's tables. */
    it('refuses tables that carry no schema_version of ours', async () => {
      await execute(store.pool, `CREATE TABLE \`${PREFIX}account\` (\`id\` INT PRIMARY KEY)`);

      await expect(dropSchema(store.pool, resolveTables(PREFIX), { prefix: PREFIX })).rejects.toThrow(
        /refusing to drop/
      );

      await execute(store.pool, `DROP TABLE \`${PREFIX}account\``);
    });
  });

  describe('the account cycle, on real rows', () => {
    beforeAll(async () => {
      await migrate(store.pool, resolveTables(PREFIX), { prefix: PREFIX });
      await store.admin.ensureRole('member', { permissions: ['spaceRead'] });
    });

    it('stores, finds and revokes a session', async () => {
      const id = await store.admin.ensureAccount({
        username: 'itest',
        email: 'itest@example.test',
        password: 'pw',
        verified: true,
        roles: ['member']
      });

      await store.users.sessions.saveSession(
        id,
        { token: 'tok-a', expiresAt: 9999999999, refreshToken: 'ref-a', refreshExpiresAt: 9999999999 },
        { client: { userAgent: 'integration' } }
      );

      const actor = await store.users.sessions.findAccountByToken('tok-a');
      expect(actor).toMatchObject({ id, username: 'itest', permissions: ['spaceRead'] });

      const sessions = await store.sessions.list(id, 'tok-a');
      expect(sessions).toHaveLength(1);
      expect(sessions[0]).toMatchObject({ userAgent: 'integration', current: true });

      await store.users.sessions.clearSession({ accessToken: 'tok-a' });
      expect(await store.users.sessions.findAccountByToken('tok-a')).toBeUndefined();
    });

    it('replaces a session on renewal instead of adding one', async () => {
      const id = await store.admin.ensureAccount({ username: 'itest2', email: 'itest2@example.test', password: 'pw' });

      await store.users.sessions.saveSession(id, { token: 't1', expiresAt: 9999999999, refreshToken: 'r1' });
      await store.users.sessions.saveSession(
        id,
        { token: 't2', expiresAt: 9999999999, refreshToken: 'r2' },
        { replaces: { refreshToken: 'r1' } }
      );

      expect(await store.sessions.list(id)).toHaveLength(1);
      expect(await store.users.sessions.findAccountByToken('t1')).toBeUndefined();
      expect(await store.users.sessions.findAccountByToken('t2')).toBeDefined();
    });

    it('takes an account’s sessions with it when the account goes', async () => {
      const id = await store.admin.ensureAccount({ username: 'itest3', email: 'itest3@example.test', password: 'pw' });
      await store.users.sessions.saveSession(id, { token: 't3', expiresAt: 9999999999 });

      await store.users.accounts.profile?.deleteAccount?.(id);

      expect(await store.sessions.list(id)).toEqual([]);
      expect(await store.users.sessions.findAccountByToken('t3')).toBeUndefined();
    });

    it('refuses a session held by a suspended account', async () => {
      const id = await store.admin.ensureAccount({ username: 'itest4', email: 'itest4@example.test', password: 'pw' });
      await store.users.sessions.saveSession(id, { token: 't4', expiresAt: 9999999999 });

      await store.users.accounts.admin?.setStatus(id, 'blocked');

      expect(await store.users.sessions.findAccountByToken('t4')).toBeUndefined();
    });

    /**
     * The property the whole design rests on: a parked address is invisible to every lookup that resolves an
     * account, so it cannot take over a sign-in identifier before it is confirmed.
     */
    it('parks an address without letting anything sign in with it', async () => {
      const id = await store.admin.ensureAccount({ username: 'itest5', email: 'itest5@example.test', password: 'pw' });

      await store.users.accounts.email?.setPendingEmail(id, 'moved@example.test', 'confirm-me');

      expect(await store.users.accounts.findByEmail?.('moved@example.test')).toBeUndefined();
      expect(await store.users.accounts.findById(id)).toMatchObject({ email: 'itest5@example.test' });

      const pending = await store.users.accounts.email?.findByPendingEmail('confirm-me');
      expect(pending).toMatchObject({ email: 'moved@example.test', account: { id } });

      await store.users.accounts.profile?.updateAccount(id, { email: 'moved@example.test' });
      await store.users.accounts.email?.clearPendingEmail(id);

      expect(await store.users.accounts.findByEmail?.('moved@example.test')).toMatchObject({ id });
      expect(await store.users.accounts.email?.findByPendingEmail('confirm-me')).toBeUndefined();
    });

    /** The step of the last code accepted is what refuses the same code twice: it has to survive the round trip. */
    it('keeps a second factor whole, the step of its last accepted code included', async () => {
      const id = await store.admin.ensureAccount({ username: 'itest6', email: 'itest6@example.test', password: 'pw' });
      const record = { secret: 'JBSWY3DPEHPK3PXP', confirmedAt: 1_700_000_000, recoveryCodes: ['a1', 'b2'] };

      await store.users.accounts.mfa?.save(id, record);
      expect(await store.users.accounts.mfa?.load(id)).toEqual(record);

      await store.users.accounts.mfa?.save(id, { ...record, lastUsedStep: 56_666_666 });
      expect(await store.users.accounts.mfa?.load(id)).toEqual({ ...record, lastUsedStep: 56_666_666 });
    });

    it('never resolves a blank confirmation token, however many rows have none', async () => {
      expect(await store.users.accounts.email?.findByPendingEmail('')).toBeUndefined();
      expect(await store.users.accounts.email?.findByPendingEmail('   ')).toBeUndefined();
    });

    it('searches accounts without tripping over LIKE wildcards', async () => {
      await store.admin.ensureAccount({ username: 'per%cent', email: 'percent@example.test' });

      const wildcard = await store.users.accounts.admin?.list({ search: '%' });
      const literal = await store.users.accounts.admin?.list({ search: 'per%cent' });

      // `%` is escaped, so it matches the one account whose name contains it — not every account.
      expect(wildcard?.accounts.map(account => account.username)).toEqual(['per%cent']);
      expect(literal?.accounts).toHaveLength(1);
    });
  });
  /** a store that seals a person's data keeps none of it in the clear, and is never read half-sealed. */
  describe('sealing', () => {
    it('keeps no address in the clear, finds an account by it, and refuses a store whose sealing changed', async () => {
      const sealing = personalSealing(createSealingKey());
      const sealed = await createMysqlStore({ ...CONFIG, database: DATABASE, tablePrefix: `${BARE}sealed_`, sealing });
      await sealed.users.accounts.signup?.createAccount?.({
        username: 'Ada',
        email: 'ada@example.com',
        passwordHash: 'h'
      });

      expect(await sealed.users.accounts.findByEmail?.('ADA@example.com')).toMatchObject({ email: 'ada@example.com' });
      const [rows] = await sealed.pool.query(`SELECT * FROM \`${BARE}sealed_account\``);
      expect(JSON.stringify(rows)).not.toContain('example.com');
      await sealed.close();

      await expect(createMysqlStore({ ...CONFIG, database: DATABASE, tablePrefix: `${BARE}sealed_` })).rejects.toThrow(
        'are sealed, and `sealing` is not set'
      );

      const clear = await createMysqlStore({ ...CONFIG, database: DATABASE, tablePrefix: `${BARE}clear_` });
      await clear.users.accounts.signup?.createAccount?.({
        username: 'grace',
        email: 'grace@example.com',
        passwordHash: 'h'
      });
      await clear.close();
      await expect(
        createMysqlStore({ ...CONFIG, database: DATABASE, tablePrefix: `${BARE}clear_`, sealing })
      ).rejects.toThrow('kept in the clear');
    });
  });
});
