import { addColumn, unquote } from './ddl';
import { execute, selectOne } from './query';
import { serverLog } from '../log/serverLog';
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
 *
 * And a step says whether an older build can still run against what it leaves (`breaks`): one that only adds — a
 * column, an index, a table — leaves the schema readable by every build before it, so rolling the code back after a
 * migration is a deploy, not a restore. The version table keeps the lowest build that may (`readable_from`).
 */

const CHARSET = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';

export interface SchemaStep {
  version: number;
  statements: string[];
  /**
   * What it leaves cannot be run against by a build before it: a column renamed or dropped, a meaning changed. Such a
   * change goes in two releases — the first stops reading the old shape, the second, marked, removes it — and rolling
   * back past it is restoring the database as it was before (a snapshot taken before migrating).
   */
  breaks?: true;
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
      readable_from INT UNSIGNED NOT NULL DEFAULT 0,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (component)
    ) ${CHARSET}`;

/** A version table made before builds said which of them may read it: given the column, safe to run again. */
const versionTableUpgrade = (table: string): string[] =>
  addColumn(unquote(table), 'readable_from', 'INT UNSIGNED NOT NULL DEFAULT 0 AFTER version');

/** The lowest build that may run against the schema at `version`: the last step up to it that breaks, else any. */
export const readableFrom = (schema: VersionedSchema, version: number): number =>
  schema.steps.filter(step => step.version <= version && step.breaks).at(-1)?.version ?? 0;

const recordVersion = (schema: VersionedSchema, version: number): string =>
  `INSERT INTO ${schema.versionTable} (component, version, readable_from) ` +
  `VALUES ('${schema.component}', ${String(version)}, ${String(readableFrom(schema, version))}) ` +
  'ON DUPLICATE KEY UPDATE version = VALUES(version), readable_from = VALUES(readable_from)';

/**
 * Every statement from `fromVersion` on, in order, the version recorded after each step — what the store runs itself,
 * for a deployment whose database user may not alter tables and applies them with its own tool. Applied by hand, the
 * store then reads the same version it would have written, and upgrades on from there.
 */
export const versionedStatements = (schema: VersionedSchema, fromVersion = 0): string[] => {
  const steps = schema.steps.filter(step => step.version > fromVersion);
  if (steps.length === 0) {
    return [];
  }

  return [
    // A database at a version has the table that says so; from nothing, it is made first.
    ...(fromVersion === 0 ? [versionTableStatement(schema.versionTable)] : []),
    ...versionTableUpgrade(schema.versionTable),
    ...steps.flatMap(step => [...step.statements, recordVersion(schema, step.version)])
  ];
};

/** Where the database's schema stands: its version, and the lowest build that may run against it. */
export interface SchemaStanding {
  version: number;
  readableFrom: number;
}

const codeOf = (error: unknown): unknown => (error instanceof Error && 'code' in error ? error.code : undefined);

/**
 * Where the database stands: version 0 when it has none — no version table yet, or no row of this schema in it. A
 * version table from before builds said who may read it is read as readable by none older than itself.
 */
export const readSchemaStanding = async (db: Queryable, schema: VersionedSchema): Promise<SchemaStanding> => {
  try {
    const row = await selectOne<{ version: number; readable_from: number }>(
      db,
      `SELECT version, readable_from FROM ${schema.versionTable} WHERE component = ?`,
      [schema.component]
    );

    return { version: row?.version ?? 0, readableFrom: row?.readable_from ?? 0 };
  } catch (error) {
    if (codeOf(error) === 'ER_NO_SUCH_TABLE') {
      return { version: 0, readableFrom: 0 };
    }

    if (codeOf(error) === 'ER_BAD_FIELD_ERROR') {
      const row = await selectOne<{ version: number }>(
        db,
        `SELECT version FROM ${schema.versionTable} WHERE component = ?`,
        [schema.component]
      );

      return { version: row?.version ?? 0, readableFrom: row?.version ?? 0 };
    }

    throw error;
  }
};

/** The version the database is at: 0 when it has none. */
export const readSchemaVersion = async (db: Queryable, schema: VersionedSchema): Promise<number> =>
  (await readSchemaStanding(db, schema)).version;

/**
 * A database migrated by a newer build that this one may not run against — a step after its version broke what it
 * reads: it would read and write rows by rules it does not have.
 */
const aheadError = (schema: VersionedSchema, standing: SchemaStanding): Error =>
  new Error(
    `@plitzi/sdk-kernel/mysql: this database's ${schema.label} is at version ${String(standing.version)}, which a build ` +
      `before ${String(standing.readableFrom)} may not run against, and this build knows ${String(latestVersion(schema))}. ` +
      `Upgrade ${schema.packageName} — or, rolling back, restore the database as it was before that release migrated it.`
  );

/** Said once per schema: a database ahead of this build that it may run against — the code rolled back, say. */
const saidAhead = new Set<string>();

/**
 * Whether this build may run against a database ahead of it: no step after it breaks what it reads. Refused with what to
 * do where one does; said once where none does.
 */
const acceptAhead = (schema: VersionedSchema, standing: SchemaStanding): void => {
  const latest = latestVersion(schema);
  if (standing.readableFrom > latest) {
    throw aheadError(schema, standing);
  }

  if (!saidAhead.has(schema.component)) {
    saidAhead.add(schema.component);
    serverLog.warn(
      'Schemas',
      `This database's ${schema.label} is at version ${String(standing.version)}, migrated by a newer build; this one ` +
        `knows ${String(latest)} and may run against it (nothing since breaks what it reads) — running. The newer release migrates it further.`
    );
  }
};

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
      for (const statement of versionTableUpgrade(schema.versionTable)) {
        await execute(connection, statement);
      }

      const standing = await readSchemaStanding(connection, schema);
      const current = standing.version;
      // Ahead of this build — the code rolled back after a migration: run against it where nothing since breaks it.
      if (current > latest) {
        acceptAhead(schema, standing);
        reportSchema({ component: schema.component, version: current, latest, migrates: true, where: options.where });

        return current;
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
  const standing = await readSchemaStanding(db, schema);
  const current = standing.version;
  if (current > latest) {
    acceptAhead(schema, standing);
    reportSchema({ component: schema.component, version: current, latest, migrates: false, where: options.where });

    return current;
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
