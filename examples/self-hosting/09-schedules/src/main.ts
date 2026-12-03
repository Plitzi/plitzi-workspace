import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createRejectLogger, createRunLogger } from '@plitzi/sdk-actions';
import { createSqliteJobQueue, createSqliteKv } from '@plitzi/sdk-actions/sqlite';
import { closeOnSignals } from '@plitzi/sdk-kernel/http';
import { consoleLogger } from '@plitzi/sdk-kernel/log';
import { createJsonAdapters } from '@plitzi/sdk-server';
import { createPlatform } from '@plitzi/sdk-server/platform';

import { SPACE_ID, space } from './actions.ts';
import { offlineData } from './space.ts';
import { createActivityLog } from './store/activity.ts';
import { openDatabase } from './store/database.ts';
import { createFunctions } from './tasks.ts';

const PORT = Number(process.env.PORT ?? 4016);
// Loopback unless told otherwise: a container publishes a port only from an address it listens on.
const HOST = process.env.HOST ?? '127.0.0.1';
const here = path.dirname(fileURLToPath(import.meta.url));

/**
 * The file every replica shares. Start a second process on another port with the same path and it is a second
 * replica: same jobs, same schedules, same single-flight keys.
 */
const DATABASE = process.env.QUEUE_DB ?? path.resolve(here, '../.data/queue.db');

/** What this process is called in the job history and the activity feed. */
const REPLICA = process.env.REPLICA ?? `replica-${PORT}`;
/** How long a claim on a job lasts without renewal, and how long a run may take. Shorter ones make a dead replica's
 *  job move over sooner — what the e2e suite does, so it does not sit through the demo's pace. */
const LEASE_MS = Number(process.env.LEASE_MS ?? 10_000);
const RUN_TIMEOUT_MS = Number(process.env.RUN_TIMEOUT_MS ?? 30_000);

const db = openDatabase(DATABASE);
// The SDK's own queue in SQLite, every replica claiming from the same file — the rules any queue keeps are its own.
const queue = createSqliteJobQueue({ db });
// The SDK's own SQLite store, in the queue's file: a stalled replica waking up finds the single-flight keys taken.
const kv = createSqliteKv({ db, table: 'kv' });
const activity = createActivityLog(db);

const runLogger = createRunLogger(consoleLogger);

const json = createJsonAdapters({
  offlineData: offlineData(),
  deployment: { spaceId: SPACE_ID, environment: 'main', revision: 0 }
});

/**
 * A page server that runs scheduled and delayed jobs, over stores it brings itself.
 *
 * Three seams make it self-hosted, and each is one key below: `jobs.queue` (where work waits), `kv` (where the run
 * guards take their single-flight keys — shared, or two replicas each think they are alone) and `adapters.space` (where
 * the action documents are). `sdk-server` connects to nothing on its own; everything it keeps, it keeps here.
 */
const server = createPlatform({
  devMode: process.env.NODE_ENV !== 'production',
  logger: consoleLogger,
  adapters: { ...json, space: { ...json.space, ...space } },
  // The board is different on every request, which is exactly what a page cache is not for.
  cache: { ttlMs: 0 },
  rsc: { cacheTtlMs: 0 },
  functions: { native: [createFunctions({ queue, activity, space, replica: REPLICA })] },
  action: {
    kv,
    // Room for the slow export; every other run here finishes in milliseconds.
    limits: { timeoutMs: RUN_TIMEOUT_MS },
    jobs: {
      queue,
      // The self-hosted shape: one space, named once. A multi-tenant deployment answers `adapters.space.scheduled`.
      spaces: [SPACE_ID],
      // Jobs this replica runs at once. The number to raise when a backlog drains too slowly.
      workers: 2,
      workerId: REPLICA,
      /**
       * Tighter than the defaults, so the demo moves at the speed of someone watching it. In production the
       * defaults are the right ones: a one-second poll, a fifteen-second sweep (a cron's resolution is a minute),
       * a thirty-second lease and a backoff that starts at thirty seconds.
       */
      pollMs: 500,
      schedulePollMs: 2_000,
      leaseMs: LEASE_MS,
      maxAttempts: 3,
      backoff: { baseMs: 2_000, maxMs: 10_000 }
    },
    // Every run but the board's own, which the page asks for every two seconds and would drown the rest.
    onRun: record => (record.trigger === 'render' ? undefined : runLogger(record)),
    onReject: createRejectLogger(consoleLogger)
  }
});

await server.listen(PORT, HOST);

/**
 * ^C drains rather than drops: `close` stops claiming, waits for the jobs this replica is RUNNING to finish — renewing
 * their claims meanwhile, so the other replica never takes one over — and only then lets go of the file. What is still
 * waiting stays in the queue for the other replica. `kill -9` is the other way out, and the one worth trying with two
 * replicas running — the job it was holding is taken over by the other one once its lease lapses.
 */
closeOnSignals(server, { afterClose: () => db.close() });

console.log(`[scheduler] ${REPLICA} on http://127.0.0.1:${PORT}/ — queue in ${DATABASE}`);
console.log(`[scheduler] a second replica: PORT=${PORT + 1} yarn start`);
