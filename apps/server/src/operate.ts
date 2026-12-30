import { parseArgs } from 'node:util';

import {
  beginMaintenance,
  endMaintenance,
  MAINTENANCE_ENV,
  maintenanceEndOf,
  maintenanceStoreFor
} from '@plitzi/sdk-kernel/maintenance';

import { edgePurgersFromEnv, purgeMaintenanceCopies } from './core/edge/purge';

import type { MaintenanceState, MaintenanceStore } from '@plitzi/sdk-kernel/maintenance';
import type { SchemaStanding, VersionedSchema } from '@plitzi/sdk-kernel/mysql';
import type { RedisConnection } from '@plitzi/sdk-kernel/redis';
import type { Pool } from 'mysql2/promise';

/**
 * `plitzi-server`: what a release runs against a deployment, from a pipeline or a person's terminal — the same image the
 * servers run, as a step of its own (an ECS task, a Kubernetes Job, a Helm hook):
 *
 *   plitzi-server maintenance on --message "…" --until 2026-12-06T10:00Z
 *   plitzi-server migrate status | plan | apply
 *   plitzi-server maintenance off
 *   plitzi-server maintenance          asked step by step, in a terminal
 *
 * Where things are is said by flags or the environment, as the servers are told it: `--mysql` (`PLITZI_MYSQL_URL`), the
 * schemas the deployment keeps there (`--auth-prefix` / `PLITZI_AUTH_TABLE_PREFIX`, `--jobs-prefix` /
 * `PLITZI_JOBS_TABLE_PREFIX` — each given is one migrated), and `--redis` (`PLITZI_REDIS_URL`, `--redis-prefix` /
 * `PLITZI_REDIS_PREFIX`) where every replica reads maintenance — else `--file`, for a deployment of one.
 *
 * Exit codes: 0 done (or nothing pending), 1 pending (`migrate status`) or failed, 2 asked wrongly.
 */

const USAGE = `plitzi-server — a deployment's release steps (a project's own server: plitzi-server start --help)

  maintenance           asked step by step, in a terminal: where it stands, then on or off
  maintenance on [--message <text>] [--until <ISO date | 30m | 2h>] [--by <who>]
  maintenance off
  maintenance status
  edge purge <host...>  the copy of each host's maintenance page dropped where the edge keeps it
                        (PLITZI_EDGE_PURGE=nginx,cloudflare,cloudfront,gcp — README § When the server cannot be reached)
  migrate status        each schema's version against this build's; exit 1 if any is pending
  migrate plan          the SQL that apply would run, for review
  migrate apply         migrate each schema now, step by step, under the schema lock

  --mysql <url>         PLITZI_MYSQL_URL       the database the stores keep their tables in
  --auth-prefix <p>     PLITZI_AUTH_TABLE_PREFIX   the account store's tables (@plitzi/sdk-kernel/mysql)
  --jobs-prefix <p>     PLITZI_JOBS_TABLE_PREFIX   the job queue's and kv's (@plitzi/sdk-actions/mysql)
  --redis <url>         PLITZI_REDIS_URL       where every replica reads maintenance
  --redis-prefix <p>    PLITZI_REDIS_PREFIX    the deployment's Redis prefix (default plitzi:)
  --file <path>         without Redis: the maintenance file (default tmp/maintenance.json)
  --json                one object, for a pipeline

  ${MAINTENANCE_ENV.on}=on, set on every role, puts the deployment under maintenance as it starts, whatever the
  store says (${MAINTENANCE_ENV.message}, ${MAINTENANCE_ENV.until}, ${MAINTENANCE_ENV.token}): where the store cannot be
  reached from outside — an ECS task, a Cloud Run service, a Kubernetes Deployment. It ends with a deploy without it.
`;

export interface OperateIo {
  out: (line: string) => void;
  err: (line: string) => void;
  env: NodeJS.ProcessEnv;
  /** Asks a person and answers what they typed: given where the command runs in a terminal, for `maintenance` alone. */
  ask?: (question: string) => Promise<string>;
}

class AskedWrongly extends Error {}

const OPTIONS = {
  mysql: { type: 'string' },
  auth: { type: 'boolean' },
  'auth-prefix': { type: 'string' },
  jobs: { type: 'boolean' },
  'jobs-prefix': { type: 'string' },
  redis: { type: 'string' },
  'redis-prefix': { type: 'string' },
  file: { type: 'string' },
  message: { type: 'string' },
  until: { type: 'string' },
  by: { type: 'string' },
  json: { type: 'boolean' },
  help: { type: 'boolean' }
} as const;

const parse = (argv: string[]) => parseArgs({ args: argv, allowPositionals: true, options: OPTIONS });

type Values = ReturnType<typeof parse>['values'];

const option = (value: string | undefined, env: string | undefined): string | undefined =>
  value !== undefined && value !== '' ? value : env !== undefined && env !== '' ? env : undefined;

/** The deployment's Redis, connected for this command alone — `ioredis`, the driver the servers are given. */
const connectRedis = async (url: string, prefix: string): Promise<{ redis: RedisConnection; close: () => void }> => {
  let Redis: typeof import('ioredis').default;
  try {
    ({ default: Redis } = await import('ioredis'));
  } catch {
    throw new AskedWrongly('--redis needs `ioredis` installed beside @plitzi/sdk-server (the driver its servers use)');
  }

  const client = new Redis(url, { lazyConnect: true, maxRetriesPerRequest: 2 });
  await client.connect();

  return {
    // The command's own client: what the kernel's maintenance store reads and writes of it (`get`, `set`, `del`).
    redis: { client: () => client, prefix },
    close: () => {
      client.disconnect();
    }
  };
};

/** One schema the deployment keeps, as the command migrates it. */
interface Kept {
  name: 'auth' | 'jobs';
  prefix: string;
  schema: VersionedSchema;
  migrate: (pool: Pool) => Promise<number>;
}

const keptSchemas = async (auth: string | undefined, jobs: string | undefined): Promise<Kept[]> => {
  const kept: Kept[] = [];
  if (auth !== undefined) {
    const { migrate, mysqlAuthSchema, resolveTables } = await import('@plitzi/sdk-kernel/mysql');
    kept.push({
      name: 'auth',
      prefix: auth,
      schema: mysqlAuthSchema(auth),
      migrate: pool => migrate(pool, resolveTables(auth), { prefix: auth })
    });
  }

  if (jobs !== undefined) {
    const { migrateJobTables, mysqlJobSchema } = await import('@plitzi/sdk-actions/mysql');
    kept.push({
      name: 'jobs',
      prefix: jobs,
      schema: mysqlJobSchema(jobs),
      migrate: pool => migrateJobTables(pool, jobs)
    });
  }

  return kept;
};

const standingText = (kept: Kept, standing: SchemaStanding, latest: number): string => {
  const where = `${kept.name} (${kept.schema.label}${kept.prefix ? `, prefix ${kept.prefix}` : ''})`;
  if (standing.version === latest) {
    return `${where}: version ${String(latest)} — current`;
  }

  if (standing.version < latest) {
    return `${where}: version ${String(standing.version)} → ${String(latest)} — ${String(latest - standing.version)} step(s) pending`;
  }

  return `${where}: version ${String(standing.version)}, ahead of this build's ${String(latest)} — ${
    standing.readableFrom > latest
      ? `this build may NOT run against it (a later step broke it)`
      : 'this build may run against it'
  }`;
};

const migrateCommand = async (action: string, values: Values, io: OperateIo): Promise<number> => {
  const url = option(values.mysql, io.env.PLITZI_MYSQL_URL);
  const auth =
    option(values['auth-prefix'], io.env.PLITZI_AUTH_TABLE_PREFIX) ?? (values.auth === true ? '' : undefined);
  const jobs =
    option(values['jobs-prefix'], io.env.PLITZI_JOBS_TABLE_PREFIX) ?? (values.jobs === true ? '' : undefined);
  if (!url) {
    throw new AskedWrongly('migrate needs the database: --mysql <url> or PLITZI_MYSQL_URL');
  }

  if (auth === undefined && jobs === undefined) {
    throw new AskedWrongly(
      'migrate needs the schemas the deployment keeps: --auth (or --auth-prefix <p>) and/or --jobs (or --jobs-prefix <p>)'
    );
  }

  const kept = await keptSchemas(auth, jobs);
  const { createPool, latestVersion, readSchemaStanding, versionedStatements } =
    await import('@plitzi/sdk-kernel/mysql');
  const pool = await createPool({ url, tablePrefix: '' });
  try {
    const read = await Promise.all(
      kept.map(async each => ({
        each,
        standing: await readSchemaStanding(pool, each.schema),
        latest: latestVersion(each.schema)
      }))
    );

    if (action === 'status') {
      const pending = read.some(({ standing, latest }) => standing.version < latest);
      if (values.json) {
        io.out(
          JSON.stringify({
            pending,
            schemas: read.map(({ each, standing, latest }) => ({
              schema: each.name,
              component: each.schema.component,
              prefix: each.prefix,
              version: standing.version,
              latest,
              readableFrom: standing.readableFrom
            }))
          })
        );
      } else {
        read.forEach(({ each, standing, latest }) => io.out(standingText(each, standing, latest)));
      }

      return pending ? 1 : 0;
    }

    if (action === 'plan') {
      const plan = read.map(({ each, standing }) => ({
        schema: each.name,
        from: standing.version,
        statements: versionedStatements(each.schema, standing.version)
      }));
      if (values.json) {
        io.out(JSON.stringify({ plan }));
      } else {
        for (const { schema, from, statements } of plan) {
          io.out(
            statements.length === 0 ? `-- ${schema}: nothing to apply` : `-- ${schema}: from version ${String(from)}`
          );
          statements.forEach(statement => io.out(`${statement};`));
        }
      }

      return 0;
    }

    // apply: one schema after the other, each step recorded as it lands — a failure stops here, and running it again
    // resumes at the step that failed.
    const applied: { schema: string; from: number; to: number }[] = [];
    for (const { each, standing } of read) {
      const to = await each.migrate(pool);
      applied.push({ schema: each.name, from: standing.version, to });
      if (!values.json) {
        io.out(
          to === standing.version
            ? `${each.name}: version ${String(to)} — nothing to apply`
            : `${each.name}: migrated ${String(standing.version)} → ${String(to)}`
        );
      }
    }

    if (values.json) {
      io.out(JSON.stringify({ applied }));
    }

    return 0;
  } finally {
    await pool.end();
  }
};

/** What `maintenance on` is told: what visitors read, when it is expected to end, who began it, and how to answer. */
export type MaintenanceAsked = { message?: string; until?: string; by?: string; json?: boolean };

const statusLine = (state: MaintenanceState, store: MaintenanceStore): string =>
  state.on
    ? `Under maintenance since ${state.since}${state.until ? `, until ${state.until}` : ''}${state.by ? `, by ${state.by}` : ''}${state.message ? ` — "${state.message}"` : ''} (${store.where})`
    : `Not under maintenance (${store.where})`;

const begin = async (store: MaintenanceStore, asked: MaintenanceAsked, io: OperateIo): Promise<number> => {
  const { state, token } = await beginMaintenance(store, {
    ...(asked.message === undefined ? {} : { message: asked.message }),
    ...(asked.until === undefined ? {} : { until: asked.until }),
    ...(asked.by === undefined ? {} : { by: asked.by })
  });
  if (asked.json) {
    io.out(JSON.stringify({ state: { ...state, bypass: undefined }, token, where: store.where }));
  } else {
    io.out(`Under maintenance — ${store.where}. Every replica answers 503 within a few seconds.`);
    io.out(`Your way through, to try the release before it opens: ?plitzi-maintenance=${token}`);
    io.out(`(or the header x-plitzi-maintenance: ${token}). It is said once: keep it.`);
  }

  return 0;
};

const end = async (store: MaintenanceStore, asked: MaintenanceAsked, io: OperateIo): Promise<number> => {
  await endMaintenance(store);
  io.out(
    asked.json
      ? JSON.stringify({ state: { on: false }, where: store.where })
      : `Out of maintenance — ${store.where}. Every replica serves again within a few seconds.`
  );

  return 0;
};

const yes = (answer: string): boolean => /^(y|yes|s|si|sí)$/i.test(answer.trim());

/** Asked until it is a date and time, a while from now, or nothing — each wrong answer said, never taken as none. */
const askUntil = async (ask: (question: string) => Promise<string>, io: OperateIo): Promise<string | undefined> => {
  for (;;) {
    const answer = (
      await ask('When is it expected to end? A while from now (30m, 2h) or a date (ISO); Enter for none: ')
    ).trim();
    if (!answer) {
      return undefined;
    }

    try {
      return maintenanceEndOf(answer);
    } catch (error) {
      io.err(error instanceof Error ? error.message : String(error));
    }
  }
};

/**
 * The command asked step by step, for a person at a terminal: where it stands, then — under maintenance — whether to
 * end it, or what visitors are told, until when and by whom, each said back before anything is written.
 */
const interactive = async (
  store: MaintenanceStore,
  ask: (question: string) => Promise<string>,
  io: OperateIo
): Promise<number> => {
  const state = await store.read();
  io.out(statusLine(state, store));
  if (store.fixed) {
    io.out(store.fixed);

    return 0;
  }

  if (state.on) {
    if (!yes(await ask('End it now? Every replica serves again within a few seconds. [y/N] '))) {
      io.out('Left under maintenance.');

      return 0;
    }

    return end(store, {}, io);
  }

  const message = (await ask('What are visitors told? Enter for the platform’s own words: ')).trim();
  const until = await askUntil(ask, io);
  const fallbackBy = io.env.USER ?? 'an operator';
  const by = (await ask(`Who begins it? [${fallbackBy}] `)).trim() || fallbackBy;
  const told = [
    message ? `"${message}"` : 'the platform’s own words',
    until ? `until ${until}` : 'no end said',
    `by ${by}`
  ];
  if (
    !yes(
      await ask(
        `Put ${store.where} under maintenance — ${told.join(', ')}? Every replica answers 503 within a few seconds. [y/N] `
      )
    )
  ) {
    io.out('Nothing changed.');

    return 0;
  }

  return begin(store, { ...(message ? { message } : {}), ...(until ? { until } : {}), by }, io);
};

/**
 * `maintenance on | off | status` — or, with no action, asked step by step where a person can answer (`io.ask`) —
 * against a store the caller chose: what `plitzi-server` reads from its flags, and what a deployment with its own
 * (Plitzi's `yarn maintenance`) hands it.
 */
export const runMaintenance = async (
  store: MaintenanceStore,
  action: string,
  asked: MaintenanceAsked,
  io: OperateIo
): Promise<number> => {
  if (action === '') {
    if (!io.ask) {
      throw new AskedWrongly('maintenance needs on, off or status where nobody can be asked (no terminal)');
    }

    return interactive(store, io.ask, io);
  }

  if (action === 'on') {
    return begin(store, asked, io);
  }

  if (action === 'off') {
    return end(store, asked, io);
  }

  if (action !== 'status') {
    throw new AskedWrongly(`maintenance ${action} is none of on, off, status — or nothing, to be asked`);
  }

  const state = await store.read();
  io.out(
    asked.json
      ? JSON.stringify({ state: state.on ? { ...state, bypass: undefined } : state, where: store.where })
      : statusLine(state, store)
  );

  return 0;
};

const maintenanceCommand = async (action: string, values: Values, io: OperateIo): Promise<number> => {
  const url = option(values.redis, io.env.PLITZI_REDIS_URL);
  const connected = url
    ? await connectRedis(url, option(values['redis-prefix'], io.env.PLITZI_REDIS_PREFIX) ?? 'plitzi:')
    : undefined;
  const file = option(values.file, undefined);
  try {
    const store: MaintenanceStore = maintenanceStoreFor({
      ...(connected ? { redis: connected.redis } : {}),
      ...(file ? { file } : {}),
      env: io.env
    });

    return await runMaintenance(
      store,
      action,
      {
        ...(values.message === undefined ? {} : { message: values.message }),
        ...(values.until === undefined ? {} : { until: values.until }),
        ...(values.by === undefined ? {} : { by: values.by }),
        ...(values.json ? { json: true } : {})
      },
      io
    );
  } finally {
    connected?.close();
  }
};

/** `edge purge <host...>`: every layer the environment names told to drop the hosts' copies; exit 1 if one failed. */
const edgeCommand = async (hosts: string[], values: Values, io: OperateIo): Promise<number> => {
  if (hosts.length === 0) {
    throw new AskedWrongly('edge purge needs the hosts whose copies to drop: plitzi-server edge purge shop.example');
  }

  const purgers = edgePurgersFromEnv(io.env);
  if (purgers.length === 0) {
    throw new AskedWrongly(
      'No edge is named: set PLITZI_EDGE_PURGE (nginx, cloudflare, cloudfront, gcp) and what each needs'
    );
  }

  const outcome = await purgeMaintenanceCopies(purgers, hosts);
  if (values.json) {
    io.out(JSON.stringify({ hosts, ...outcome }));
  } else {
    for (const name of outcome.purged) {
      io.out(`${name}: dropped the copy of ${hosts.join(', ')}`);
    }

    for (const { name, error } of outcome.failed) {
      io.err(`${name}: ${error}`);
    }
  }

  return outcome.failed.length > 0 ? 1 : 0;
};

/** Runs one command; answers its exit code. */
export const operate = async (argv: string[], io: OperateIo): Promise<number> => {
  let parsed: ReturnType<typeof parse>;
  try {
    parsed = parse(argv);
  } catch (error) {
    io.err(`${error instanceof Error ? error.message : String(error)}\n\n${USAGE}`);

    return 2;
  }

  const command = parsed.positionals.at(0);
  const action = parsed.positionals.at(1) ?? '';
  const values = parsed.values;
  if (values.help || !command) {
    io.out(USAGE);

    return values.help ? 0 : 2;
  }

  try {
    if (command === 'migrate' && ['status', 'plan', 'apply'].includes(action)) {
      return await migrateCommand(action, values, io);
    }

    if (command === 'maintenance') {
      return await maintenanceCommand(action, values, io);
    }

    if (command === 'edge' && action === 'purge') {
      return await edgeCommand(parsed.positionals.slice(2), values, io);
    }

    io.err(`Not a command: ${[command, action].filter(Boolean).join(' ')}\n\n${USAGE}`);

    return 2;
  } catch (error) {
    if (error instanceof AskedWrongly) {
      io.err(error.message);

      return 2;
    }

    io.err(error instanceof Error ? error.message : String(error));

    return 1;
  }
};
