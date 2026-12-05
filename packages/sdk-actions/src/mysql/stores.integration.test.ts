import { afterAll, describe, expect, it } from 'vitest';

import { createPool, selectRows } from '@plitzi/sdk-kernel/mysql';
import { execute } from '@plitzi/sdk-kernel/mysql';
import { reportedSchemas } from '@plitzi/sdk-kernel/schemas';
import { runName } from '@plitzi/sdk-kernel/testing';
import { dropTablesOfGoneRuns, dropTablesOfThisRun } from '@plitzi/sdk-kernel/testing';

import { createMysqlJobQueue } from './jobQueue';
import { createMysqlKv } from './kv';
import { jobTables, mysqlJobSchemaStatements } from './schema';
import { describeJobQueue, describeKv } from '../engine/jobs/tests/jobQueueContract';
import { JOB_SCHEMA_VERSION } from '../schemas';

import type { Pool } from 'mysql2/promise';

/**
 * The MySQL helpers against a real MySQL, through the same contract the in-process stores keep.
 *
 * Same database and credentials as the account store's integration test, under a prefix of its own — this run's: two
 * runs at once (another session, the workspace's suite beside a package's) emptied and locked each other's rows, and
 * a test waiting on a lock timed out. Its tables are dropped at the end, and those of a run killed before its end at
 * the start; skipped — not failed — with no MySQL.
 */
const BASE = 'itest_jobs';
const PREFIX = `${runName(BASE)}_`;

const open = async (): Promise<Pool | undefined> => {
  try {
    const pool = await createPool({
      host: process.env.MYSQL_HOST ?? '127.0.0.1',
      port: Number(process.env.MYSQL_PORT ?? 33006),
      user: process.env.MYSQL_USER ?? 'user',
      password: process.env.MYSQL_PASSWORD ?? 'password',
      database: process.env.MYSQL_TEST_DATABASE ?? 'plitzi_example',
      tablePrefix: PREFIX
    });
    await execute(pool, 'SELECT 1');

    return pool;
  } catch {
    return undefined;
  }
};

const pool = await open();
// Outside `open`: a failure here is one, never taken for a machine with no MySQL.
const gone = pool ? await dropTablesOfGoneRuns(pool, BASE) : [];
if (gone.length > 0) {
  console.log(`[itest] dropped what runs killed before their end left: ${gone.join(', ')}`);
}

afterAll(async () => {
  if (pool) {
    await dropTablesOfThisRun(pool, BASE);
  }

  await pool?.end();
});

/** The pool, where a test runs at all — the suites below are skipped when there is none. */
const connected = (): Pool => {
  if (!pool) {
    throw new Error('no MySQL to run against');
  }

  return pool;
};

const tables = jobTables(PREFIX);
const emptied =
  (...names: string[]) =>
  async () => {
    for (const name of names) {
      await execute(connected(), `DELETE FROM ${name}`);
    }
  };

describeJobQueue(
  'mysql',
  async () => {
    const queue = createMysqlJobQueue({ pool: connected(), tablePrefix: PREFIX });
    // The tables are made on first use; the test empties them, so it uses the queue once first.
    await queue.listSchedules([1]);

    return { queue, clear: emptied(tables.jobs, tables.schedules) };
  },
  pool !== undefined
);

describeKv(
  'mysql',
  async () => {
    const kv = createMysqlKv({ pool: connected(), tablePrefix: PREFIX });
    await kv.get('warm-up');

    return { kv, clear: emptied(tables.kv) };
  },
  pool !== undefined
);

/**
 * What a deployment that upgrades meets: tables an earlier release made. Brought to this build as the queue opens, or —
 * its DDL its own tool's to apply — refused, naming the version to apply from; never an "Unknown column" on the first
 * job that reads what the new code expects.
 */
describe.skipIf(pool === undefined)('the job tables, made by an earlier release', () => {
  const UPGRADE = `${PREFIX}upgrade_`;
  const t = jobTables(UPGRADE);

  const dropAll = async (): Promise<void> => {
    for (const table of [t.jobs, t.schedules, t.kv, `\`${UPGRADE}action_schema_version\``]) {
      await execute(connected(), `DROP TABLE IF EXISTS ${table}`);
    }
  };

  /** The tables as `@plitzi/sdk-server` 0.39 made them: no version kept, a job's memory not recorded, two indexes fewer. */
  const asSdkServerMadeThem = async (): Promise<void> => {
    await dropAll();
    // The first step's tables — `CREATE TABLE` alone, the version table and its row left out.
    for (const statement of mysqlJobSchemaStatements(UPGRADE).filter(each =>
      each.startsWith('CREATE TABLE IF NOT EXISTS `')
    )) {
      if (!statement.includes('action_schema_version')) {
        await execute(connected(), statement);
      }
    }
    await execute(
      connected(),
      `ALTER TABLE ${t.jobs} DROP COLUMN holder_memory_mb, DROP COLUMN needs_memory_mb, DROP COLUMN near_memory_limit,
        DROP INDEX action_jobs_due, DROP INDEX action_jobs_updated`
    );
  };

  const jobColumns = async (): Promise<string[]> =>
    (
      await selectRows<{ name: string }>(
        connected(),
        `SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS
          WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME LIKE '%memory%' ORDER BY COLUMN_NAME`,
        [t.jobs.replace(/`/g, '')]
      )
    ).map(row => row.name);

  it('are brought to this build as the queue opens, and say so', async () => {
    await asSdkServerMadeThem();
    await createMysqlJobQueue({ pool: connected(), tablePrefix: UPGRADE }).listSchedules([1]);

    expect(await jobColumns()).toEqual(['holder_memory_mb', 'near_memory_limit', 'needs_memory_mb']);
    expect(reportedSchemas().find(schema => schema.component === 'sdk-actions-jobs')).toMatchObject({
      version: JOB_SCHEMA_VERSION,
      latest: JOB_SCHEMA_VERSION
    });
  });

  it('are refused by a queue that migrates nothing, naming the version to apply from', async () => {
    await asSdkServerMadeThem();

    await expect(
      createMysqlJobQueue({ pool: connected(), tablePrefix: UPGRADE, createTables: false }).listSchedules([1])
    ).rejects.toThrow(
      `job tables is at version 0 and this build needs ${String(JOB_SCHEMA_VERSION)}. Apply mysqlJobSchemaStatements('${UPGRADE}', 0)`
    );
  });

  it('open once the statements it named are applied by hand — each safe to apply again', async () => {
    await asSdkServerMadeThem();
    for (const statement of [...mysqlJobSchemaStatements(UPGRADE), ...mysqlJobSchemaStatements(UPGRADE)]) {
      await execute(connected(), statement);
    }

    await createMysqlJobQueue({ pool: connected(), tablePrefix: UPGRADE, createTables: false }).listSchedules([1]);

    expect(await jobColumns()).toEqual(['holder_memory_mb', 'near_memory_limit', 'needs_memory_mb']);
  });

  it('refuse a queue made before jobs carried their target, naming what to do', async () => {
    await dropAll();
    await execute(
      connected(),
      `CREATE TABLE ${t.jobs} (id VARCHAR(191) NOT NULL, space_id BIGINT NOT NULL, action_id VARCHAR(191) NOT NULL,
        PRIMARY KEY (id))`
    );

    await expect(createMysqlJobQueue({ pool: connected(), tablePrefix: UPGRADE }).listSchedules([1])).rejects.toThrow(
      /was made by @plitzi\/sdk-server before 0\.38\.18 .* drop/
    );
    await dropAll();
  });
});
