import {
  addColumn,
  addIndex,
  applySchema,
  assertSchemaCurrent,
  latestVersion,
  selectOne,
  versionedStatements
} from '@plitzi/sdk-kernel/mysql';

import type { VersionedSchema } from '@plitzi/sdk-kernel/mysql';
import type { Pool } from 'mysql2/promise';

/** The tables the job queue and the key/value store keep, backticked and prefixed. */
export type JobTables = { jobs: string; schedules: string; kv: string };

const PREFIX = /^[A-Za-z0-9_]*$/;

/**
 * Table names under a prefix. A prefix is part of an identifier, which no driver can bind as a parameter — so it is
 * held to the characters an unquoted identifier may use, and refused otherwise, rather than escaped and hoped for.
 */
export const jobTables = (prefix = ''): JobTables => {
  if (!PREFIX.test(prefix)) {
    throw new Error(`@plitzi/sdk-actions/mysql: tablePrefix "${prefix}" may only use letters, digits and underscores`);
  }

  return {
    jobs: `\`${prefix}action_jobs\``,
    schedules: `\`${prefix}action_schedules\``,
    kv: `\`${prefix}action_kv\``
  };
};

const CHARSET = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';

/**
 * The tables, as they are made from nothing — the first step of the job queue's versioned schema.
 *
 * Instants are epoch milliseconds in `BIGINT`, read from the SERVER's clock; `history` and `input` are JSON kept as
 * text, because they are only ever read whole. Separate from the account store's schema and its version: a deployment
 * can use either without the other.
 *
 * A `kv` key is BYTES, as it is in Redis and in memory: under a collation `Board` and `board` — and `a` and `a ` — were
 * one key here and two everywhere else. A value is a `MEDIUMTEXT`: a `TEXT` stops at 64 KB, and past it MySQL
 * refuses the write, or cuts it short where it is not strict.
 */
const createTables = (t: JobTables): string[] => [
  `CREATE TABLE IF NOT EXISTS ${t.jobs} (
      id VARCHAR(191) NOT NULL,
      space_id BIGINT NOT NULL,
      target_kind VARCHAR(16) NOT NULL,
      target_name VARCHAR(191) NOT NULL,
      target MEDIUMTEXT NOT NULL,
      environment VARCHAR(64) NOT NULL,
      input MEDIUMTEXT NOT NULL,
      due_at BIGINT NOT NULL,
      max_attempts INT NOT NULL,
      missed INT NULL,
      job_key VARCHAR(191) NULL,
      status VARCHAR(16) NOT NULL,
      run_at BIGINT NOT NULL,
      attempts INT NOT NULL DEFAULT 0,
      lease_until BIGINT NULL,
      worker_id VARCHAR(191) NULL,
      run_id VARCHAR(191) NULL,
      cancel_requested TINYINT(1) NOT NULL DEFAULT 0,
      created_at BIGINT NOT NULL,
      updated_at BIGINT NOT NULL,
      error TEXT NULL,
      history MEDIUMTEXT NOT NULL,
      expires_at BIGINT NULL,
      state MEDIUMTEXT NULL,
      progress TEXT NULL,
      result MEDIUMTEXT NULL,
      pause_requested TINYINT(1) NOT NULL DEFAULT 0,
      active_ms BIGINT NOT NULL DEFAULT 0,
      holder_memory_mb INT NULL,
      needs_memory_mb INT NULL,
      near_memory_limit TINYINT(1) NOT NULL DEFAULT 0,
      PRIMARY KEY (id),
      KEY action_jobs_pending (status, run_at),
      KEY action_jobs_lease (status, lease_until),
      KEY action_jobs_space (space_id, updated_at),
      KEY action_jobs_target (space_id, target_name, updated_at),
      KEY action_jobs_key (space_id, job_key, status),
      KEY action_jobs_expires (expires_at),
      KEY action_jobs_due (due_at),
      KEY action_jobs_updated (updated_at)
    ) ${CHARSET}`,
  `CREATE TABLE IF NOT EXISTS ${t.schedules} (
      space_id BIGINT NOT NULL,
      action_id VARCHAR(191) NOT NULL,
      cron VARCHAR(191) NOT NULL,
      timezone VARCHAR(64) NULL,
      environment VARCHAR(64) NOT NULL,
      enabled TINYINT(1) NOT NULL,
      next_run_at BIGINT NOT NULL,
      last_fire_at BIGINT NULL,
      missed INT NOT NULL DEFAULT 0,
      max_attempts INT NOT NULL,
      updated_at BIGINT NOT NULL,
      PRIMARY KEY (space_id, action_id),
      KEY action_schedules_due (enabled, next_run_at)
    ) ${CHARSET}`,
  `CREATE TABLE IF NOT EXISTS ${t.kv} (
      k VARBINARY(764) NOT NULL,
      v MEDIUMTEXT NOT NULL,
      expires_at BIGINT NULL,
      PRIMARY KEY (k),
      KEY action_kv_expires (expires_at)
    ) ${CHARSET}`
];

/**
 * Version 1, the tables as `@plitzi/sdk-actions` has published them — written to bring the shapes the job queue had
 * inside `@plitzi/sdk-server` (0.38.18 to 0.39.1) to it too: what those lacked is added where it is not there, and a
 * `kv` first made with `VARCHAR`/`TEXT` is given bytes and room. Every statement survives running twice.
 */
const stepOne = (t: JobTables): string[] => {
  const jobs = t.jobs.replace(/`/g, '');

  return [
    ...createTables(t),
    `ALTER TABLE ${t.kv} MODIFY k VARBINARY(764) NOT NULL, MODIFY v MEDIUMTEXT NOT NULL`,
    ...addColumn(jobs, 'job_key', 'VARCHAR(191) NULL AFTER missed'),
    ...addColumn(jobs, 'progress', 'TEXT NULL AFTER state'),
    ...addColumn(jobs, 'pause_requested', 'TINYINT(1) NOT NULL DEFAULT 0 AFTER result'),
    ...addColumn(jobs, 'active_ms', 'BIGINT NOT NULL DEFAULT 0 AFTER pause_requested'),
    ...addColumn(jobs, 'holder_memory_mb', 'INT NULL AFTER active_ms'),
    ...addColumn(jobs, 'needs_memory_mb', 'INT NULL AFTER holder_memory_mb'),
    ...addColumn(jobs, 'near_memory_limit', 'TINYINT(1) NOT NULL DEFAULT 0 AFTER needs_memory_mb'),
    ...addIndex(jobs, 'action_jobs_key', '(space_id, job_key, status)'),
    ...addIndex(jobs, 'action_jobs_target', '(space_id, target_name, updated_at)'),
    ...addIndex(jobs, 'action_jobs_due', '(due_at)'),
    ...addIndex(jobs, 'action_jobs_updated', '(updated_at)')
  ];
};

/** The job queue's and the kv's schema under a prefix: its steps, where its version is kept, how it is asked for. */
export const jobSchema = (prefix: string): VersionedSchema => {
  const t = jobTables(prefix);

  return {
    component: 'sdk-actions-jobs',
    label: 'job tables',
    versionTable: `\`${prefix}action_schema_version\``,
    // Append only: a released step is never edited.
    steps: [{ version: 1, statements: stepOne(t) }],
    statementsCall: fromVersion => `mysqlJobSchemaStatements('${prefix}', ${String(fromVersion)})`,
    packageName: '@plitzi/sdk-actions'
  };
};

/** Held to the version `@plitzi/sdk-actions/schemas` says, which the CLI reads without loading a driver. */
export const jobSchemaVersion = (): number => latestVersion(jobSchema(''));

/**
 * The tables, as SQL, from `fromVersion` on — every step, its version recorded after each — for a deployment that runs
 * its own migrations (`createTables: false`): the queue refuses tables behind this build's version, saying which
 * version to apply from, and reads what these record.
 */
export const mysqlJobSchemaStatements = (prefix = '', fromVersion = 0): string[] =>
  versionedStatements(jobSchema(prefix), fromVersion);

/**
 * Tables the job queue made inside `@plitzi/sdk-server` before 0.38.18, whose jobs named an action (`action_id`) where
 * they now carry their target: brought over, a job would lose what it runs. Refused, naming what to do.
 */
const refuseLegacyJobs = async (pool: Pool, prefix: string): Promise<void> => {
  const jobs = jobTables(prefix).jobs.replace(/`/g, '');
  const legacy = await selectOne<{ found: number }>(
    pool,
    `SELECT COUNT(*) AS found FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = 'action_id'`,
    [jobs]
  );
  if ((legacy?.found ?? 0) > 0) {
    throw new Error(
      `@plitzi/sdk-actions/mysql: \`${jobs}\` was made by @plitzi/sdk-server before 0.38.18 — its jobs name an action ` +
        '(`action_id`) where this build reads their target, and cannot be carried over. Let what is queued finish, ' +
        `then drop \`${jobs}\` (the schedules and the kv are kept): the queue makes it again as it opens.`
    );
  }
};

/** The server's now, in epoch ms, as an SQL expression — what every comparison reads instead of a caller's clock. */
export const NOW_MS = 'CAST(ROUND(UNIX_TIMESTAMP(NOW(3)) * 1000) AS SIGNED)';

/**
 * The tables made or brought to this build's version once per process, on first use — or, where the deployment
 * migrates them itself (`create: false`), checked to be there and refused, naming what to apply, when they are not. A
 * failure is retried by the next call rather than remembered.
 */
/**
 * The job tables brought to this build's version now — what the queue does as it opens, for a release step that migrates
 * the database itself (`plitzi-server migrate apply`): the tables of a queue older than its target refused first.
 */
export const migrateJobTables = async (pool: Pool, prefix = ''): Promise<number> => {
  await refuseLegacyJobs(pool, prefix);

  return applySchema(pool, jobSchema(prefix), { where: prefix });
};

export const ensureJobTables = (pool: Pool, prefix: string, create: boolean): (() => Promise<void>) => {
  let ready: Promise<void> | undefined;

  return async () => {
    ready ??= (async () => {
      await refuseLegacyJobs(pool, prefix);
      const schema = jobSchema(prefix);
      await (create
        ? applySchema(pool, schema, { where: prefix })
        : assertSchemaCurrent(pool, schema, { where: prefix }));
    })().catch((error: unknown) => {
      ready = undefined;
      throw error;
    });
    await ready;
  };
};
