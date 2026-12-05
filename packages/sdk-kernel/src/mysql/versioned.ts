import { execute, selectOne } from './query';
import { reportSchema } from '../schemas/registry';

import type { Queryable } from './query';
import type { Pool } from 'mysql2/promise';

/**
 * A schema that knows its version — the account store's, the job queue's — and how a database is brought to it, by its
 * store as it opens or by a person with the same SQL. One machinery for both, so neither leaves a deployment that
 * upgrades a package to write the migration the new code needs.
 *
 * Steps are append-only: a released one is never edited, since the databases that ran it would never meet the change.
 * Every step after the first is written to survive running twice (`addColumn`, `addIndex`): MySQL cannot roll back DDL,
 * so a step that failed halfway is run again from its start.
 */

const CHARSET = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';

export interface SchemaStep {
  version: number;
  statements: string[];
}

export interface VersionedSchema {
  /** Its name in the version table and in what is said of it: `sdk-server-auth`, `sdk-actions-jobs`. */
  component: string;
  /** What it is called to a person: "auth schema", "job tables". */
  label: string;
  /** The table its version is kept in, prefixed and backticked. */
  versionTable: string;
  /** In order; the last one's version is what this build migrates to. */
  steps: SchemaStep[];
  /** What a person runs to get the SQL from a version, as said when the database is behind: `mysqlSchemaStatements('app_', 7)`. */
  statementsCall: (fromVersion: number) => string;
  /** The package a database ahead of this build asks to be upgraded. */
  packageName: string;
  /** The advisory lock replicas migrate under; by default named after the version table and the component. */
  lockName?: string;
}

export const latestVersion = (schema: VersionedSchema): number => schema.steps[schema.steps.length - 1]?.version ?? 0;

const versionTableStatement = (table: string): string => `CREATE TABLE IF NOT EXISTS ${table} (
      component VARCHAR(64) NOT NULL,
      version INT UNSIGNED NOT NULL,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (component)
    ) ${CHARSET}`;

const recordVersion = (schema: VersionedSchema, version: number): string =>
  `INSERT INTO ${schema.versionTable} (component, version) VALUES ('${schema.component}', ${String(version)}) ` +
  'ON DUPLICATE KEY UPDATE version = VALUES(version)';

/**
 * Every statement from `fromVersion` on, in order, the version recorded after each step — what the store runs itself,
 * for a deployment whose database user may not alter tables and applies them with its own tool. Applied by hand, the
 * store then reads the same version it would have written, and upgrades on from there.
 */
export const versionedStatements = (schema: VersionedSchema, fromVersion = 0): string[] => [
  // A database at a version has the table that says so; from nothing, it is made first.
  ...(fromVersion === 0 ? [versionTableStatement(schema.versionTable)] : []),
  ...schema.steps
    .filter(step => step.version > fromVersion)
    .flatMap(step => [...step.statements, recordVersion(schema, step.version)])
];

/** The version the database is at: 0 when it has none — no version table yet, or no row of this schema in it. */
export const readSchemaVersion = async (db: Queryable, schema: VersionedSchema): Promise<number> => {
  try {
    const row = await selectOne<{ version: number }>(
      db,
      `SELECT version FROM ${schema.versionTable} WHERE component = ?`,
      [schema.component]
    );

    return row?.version ?? 0;
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ER_NO_SUCH_TABLE') {
      return 0;
    }

    throw error;
  }
};

/** A database migrated by a newer build: an older one would read and write rows by rules it does not have. */
const aheadError = (schema: VersionedSchema, version: number): Error =>
  new Error(
    `@plitzi/sdk-kernel/mysql: this database's ${schema.label} is at version ${String(version)} and this build only ` +
      `knows ${String(latestVersion(schema))}. Upgrade ${schema.packageName}, or point this process at a database it ` +
      'understands — the usual cause is a rollback of the code and not the database.'
  );

/**
 * Brings the database to this build's version, once, and says where it stands (`@plitzi/sdk-kernel/schemas`).
 *
 * The advisory lock is not decoration: replicas start against one database at the same moment, and without it they
 * race to apply the same steps and to bump the same version row. The version is written after EACH step: a step that
 * fails halfway is resumed, not the ones before it applied again.
 */
export const applySchema = async (
  pool: Pool,
  schema: VersionedSchema,
  options: { log?: (message: string) => void; where?: string } = {}
): Promise<number> => {
  const latest = latestVersion(schema);
  await execute(pool, versionTableStatement(schema.versionTable));

  const connection = await pool.getConnection();
  const lockName = (schema.lockName ?? `${schema.versionTable.replace(/`/g, '')}_${schema.component}`).slice(0, 64);

  try {
    const locked = await selectOne<{ acquired: number | null }>(connection, 'SELECT GET_LOCK(?, 30) AS acquired', [
      lockName
    ]);
    if (locked?.acquired !== 1) {
      throw new Error(
        `@plitzi/sdk-kernel/mysql: timed out waiting for the schema lock "${lockName}". Another process is ` +
          'migrating this database, or one died holding the lock.'
      );
    }

    try {
      // Through the connection that holds the lock, never the pool: asked of the pool while this one is held, it waited
      // for a free connection that every store opening at once held too — as many stores as the pool's size hung.
      const current = await readSchemaVersion(connection, schema);
      if (current > latest) {
        throw aheadError(schema, current);
      }

      for (const step of schema.steps.filter(candidate => candidate.version > current)) {
        for (const statement of step.statements) {
          await execute(connection, statement);
        }

        await execute(connection, recordVersion(schema, step.version));
        options.log?.(`[mysql] ${schema.label} migrated to version ${String(step.version)}`);
      }

      reportSchema({ component: schema.component, version: latest, latest, migrates: true, where: options.where });

      return latest;
    } finally {
      await connection.query('SELECT RELEASE_LOCK(?)', [lockName]);
    }
  } finally {
    connection.release();
  }
};

/**
 * For a store that migrates nothing itself: the database must be at this build's version, or it refuses to open and
 * says what to apply — never an "Unknown column" later, on the first request that reads what the new code expects.
 */
export const assertSchemaCurrent = async (
  db: Queryable,
  schema: VersionedSchema,
  options: { where?: string } = {}
): Promise<number> => {
  const latest = latestVersion(schema);
  const current = await readSchemaVersion(db, schema);
  if (current > latest) {
    throw aheadError(schema, current);
  }

  if (current < latest) {
    throw new Error(
      `@plitzi/sdk-kernel/mysql: this database's ${schema.label} is at version ${String(current)} and this build needs ` +
        `${String(latest)}. Apply ${schema.statementsCall(current)} — the steps since, each safe to run again — or let ` +
        'the store migrate it as it opens.'
    );
  }

  reportSchema({ component: schema.component, version: current, latest, migrates: false, where: options.where });

  return current;
};
