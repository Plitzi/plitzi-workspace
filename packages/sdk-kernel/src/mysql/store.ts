import { createAccountStore } from './accounts';
import { createAdmin } from './admin';
import { resolveTables, tableNames } from './config';
import { createIdentityStore } from './identities';
import { createPool } from './pool';
import { selectOne } from './query';
import { SCHEMA_VERSION, assertMigrated, authSchema, dropSchema, migrate, schemaStatements } from './schema';
import { createSessionStore } from './sessions';
import { createSpaceTokenStore } from './spaceTokens';
import { mysqlUsers } from './users';

import type { MysqlAdmin } from './admin';
import type { MysqlConfig, Tables } from './config';
import type { IdentityStore } from './identities';
import type { Queryable } from './query';
import type { SessionStore } from './sessions';
import type { MysqlUsers } from './users';
import type { VersionedSchema } from './versioned';
import type { SpaceTokenAdapters } from '../identity';
import type { Pool } from 'mysql2/promise';

export interface MysqlStore {
  /** The pool, for a deployment with queries of its own. Ended by `close()` unless it was handed in. */
  pool: Pool;
  /** The resolved, unprefixed-plus-prefix table names, so a migration tool or an error can name one. */
  tables: Record<string, string>;
  schemaVersion: number;
  /**
   * The people kept here, as `adapters.users` takes them: their accounts grouped, their sessions, the space
   * credentials. What sends mail is there only with `mail` in the config. Add what only the deployment answers beside
   * them — `access`, `providers`, `events`.
   */
  users: MysqlUsers;
  /** For `createSpaceTokenApi`. Present whether or not this deployment issues space credentials. */
  spaceTokenAdapters: SpaceTokenAdapters;
  /** The account's signed-in devices: list them, end one, end the others. */
  sessions: SessionStore;
  /** Accounts at other identity providers. Storage only — whether two are the same person is your judgement. */
  identities: IdentityStore;
  /** Seeding and administration — roles, permissions, memberships, a space's first credential. */
  admin: MysqlAdmin;
  /**
   * Removes this schema and nothing else — for a deployment that shared a database with other things and has
   * stopped using it. Returns the tables it dropped. Refuses a database it was never migrated into.
   */
  uninstall: (options?: { force?: boolean }) => Promise<string[]>;
  close: () => Promise<void>;
}

/**
 * An account store on MySQL, with the tables it needs.
 *
 * This is the batteries-included half of `createAuth`. A deployment that already has users implements the adapters
 * against its own tables and never comes here; a deployment standing one up gets the schema, the queries and the
 * traps already handled:
 *
 * ```ts
 * const store = await createMysqlStore({ url: process.env.DATABASE_URL });
 *
 * createServer({ adapters: { ...space, users: store.users }, auth: { tokens: { keys, issuer }, secret } });
 * ```
 *
 * It connects to a MySQL server; it does not start one. Where the database lives is a deployment decision and one
 * this cannot make well — a container in development, a managed instance in production, and neither of them
 * something a library should be launching behind your back.
 */
/**
 * A store either seals a person's data from its first account or never: turned on over accounts kept in the clear, a
 * lookup by index finds none of them; turned off over sealed ones, an index is read as an address. Refused at start,
 * saying which, rather than found by somebody who cannot sign in.
 */
const assertSealingKept = async (db: Queryable, t: Tables, sealing: boolean): Promise<void> => {
  let counted: { clear: string | number | null; sealed: string | number | null } | undefined;
  try {
    // `SUM` comes back as a DECIMAL — a string — and as NULL over an empty table.
    counted = await selectOne<{ clear: string | number | null; sealed: string | number | null }>(
      db,
      `SELECT SUM(email_sealed IS NULL) AS clear, SUM(email_sealed IS NOT NULL) AS sealed FROM ${t.account}`
    );
  } catch (error: unknown) {
    const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
    // No table yet — a store migrated by the deployment, not here — holds no account to protect.
    if (code === 'ER_NO_SUCH_TABLE') {
      return;
    }

    // Tables of a schema before sealing: fine where nothing is sealed, and said where sealing is asked of them.
    if (code === 'ER_BAD_FIELD_ERROR') {
      if (sealing) {
        throw new Error(
          `@plitzi/sdk-kernel/mysql: \`sealing\` is set, and ${t.account} has no column to keep a sealed address in: ` +
            `apply schema ${String(SCHEMA_VERSION)} first (\`schemaStatements()\`).`,
          { cause: error }
        );
      }

      return;
    }

    throw error;
  }

  const clear = Number(counted?.clear ?? 0);
  const sealed = Number(counted?.sealed ?? 0);
  if (sealing && clear > 0) {
    throw new Error(
      `@plitzi/sdk-kernel/mysql: \`sealing\` is set, and ${String(clear)} account(s) in ${t.account} are kept in the clear. ` +
        'A store seals from its first account: copy the accounts into a store made with it, or leave it off here.'
    );
  }

  if (!sealing && sealed > 0) {
    throw new Error(
      `@plitzi/sdk-kernel/mysql: ${String(sealed)} account(s) in ${t.account} are sealed, and \`sealing\` is not set: ` +
        'their addresses cannot be read. Give the store the key they were sealed with.'
    );
  }
};

export const createMysqlStore = async (config: MysqlConfig): Promise<MysqlStore> => {
  const { tablePrefix, autoMigrate = true, log } = config;
  const tables = resolveTables(tablePrefix);
  const pool = await createPool(config);
  const owned = !config.pool;

  // Migrated as it opens, or — its DDL applied by the deployment's own tool — checked to be at this build's version,
  // and refused, naming what to apply, when it is not.
  if (autoMigrate) {
    await migrate(pool, tables, { prefix: tablePrefix, adoptExisting: config.adoptExisting, log });
  } else {
    await assertMigrated(pool, tables, tablePrefix);
  }

  await assertSealingKept(pool, tables, config.sealing !== undefined);

  return {
    pool,
    tables: tableNames(tablePrefix),
    schemaVersion: SCHEMA_VERSION,
    users: mysqlUsers(createAccountStore(pool, tables, config.sealing), config.mail),
    spaceTokenAdapters: createSpaceTokenStore(pool, tables),
    sessions: createSessionStore(pool, tables),
    identities: createIdentityStore(pool, tables, config.sealing !== undefined),
    admin: createAdmin(pool, tables),
    uninstall: (options = {}) => dropSchema(pool, tables, { prefix: tablePrefix, force: options.force, log }),
    // A pool that was handed in is not ours to end: the deployment that opened it has other things using it.
    close: async (): Promise<void> => {
      if (owned) {
        await pool.end();
      }
    }
  };
};

export { dropSchema };

/**
 * The DDL from `fromVersion` on — every step, its version recorded after each — for a deployment whose database user may
 * not run it (`MysqlConfig.autoMigrate: false`): the store refuses to open behind this build's version, saying which
 * version to apply from, and reads what these record.
 */
export const mysqlSchemaStatements = (tablePrefix = '', fromVersion = 0): string[] =>
  schemaStatements(resolveTables(tablePrefix), fromVersion, tablePrefix);

/**
 * The account store's schema under a prefix, as the versioned machinery reads it — what a release step migrating the
 * database itself (`plitzi-server migrate`) asks where it stands and what is left to apply.
 */
export const mysqlAuthSchema = (tablePrefix = ''): VersionedSchema =>
  authSchema(resolveTables(tablePrefix), tablePrefix);

export { TABLE_NAMES, tableNames } from './config';
export { SCHEMA_VERSION } from './schema';

export type { MysqlConfig, TableKey, Tables } from './config';
export type { AccountSeed, MysqlAdmin, SpaceTokenSeed } from './admin';
export type { SessionStore } from './sessions';
export type { MysqlUsers } from './users';
export type { IdentityStore, LinkedIdentity } from './identities';
