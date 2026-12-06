import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { isRecord } from '../data/isRecord';
import { redisPrefixOf } from '../redis/connection';

import type { RedisConnection } from '../redis/connection';

/**
 * A deployment under maintenance: what its pages and calls are answered with while a release changes its databases,
 * and who may still use it — the operator, by a token made as it began. Kept where every replica reads it: the Redis the
 * replicas share, or a file for a deployment of one.
 */
export type MaintenanceState =
  | { on: false }
  | {
      on: true;
      /** When it began, ISO. */
      since: string;
      /** When it is expected to end, ISO — said to visitors and in `Retry-After`; nothing ends it but `off`. */
      until?: string;
      /** What visitors are told. */
      message?: string;
      /** Who began it: an operator, a pipeline. */
      by?: string;
      /** The operator's token, hashed: what lets them through to try the release before it opens. */
      bypass?: string;
    };

export const NOT_UNDER_MAINTENANCE: MaintenanceState = { on: false };

/** Where the state is kept, read and written whole. */
export interface MaintenanceStore {
  /** Where, said to a person: `redis plitzi:maintenance`, `file tmp/maintenance.json`. */
  where: string;
  read: () => Promise<MaintenanceState>;
  write: (state: MaintenanceState) => Promise<void>;
  /** Why it cannot be written, where it cannot: set by the deployment's environment (`maintenanceFromEnv`). */
  fixed?: string;
}

/** The file a deployment of one keeps it in, under the folder it runs from. */
export const MAINTENANCE_FILE = 'tmp/maintenance.json';

const stateOf = (value: unknown): MaintenanceState => {
  if (!isRecord(value) || value.on !== true || typeof value.since !== 'string') {
    return NOT_UNDER_MAINTENANCE;
  }

  const text = (key: string): string | undefined => (typeof value[key] === 'string' ? value[key] : undefined);
  const until = text('until');
  const message = text('message');
  const by = text('by');
  const bypass = text('bypass');

  return {
    on: true,
    since: value.since,
    ...(until ? { until } : {}),
    ...(message ? { message } : {}),
    ...(by ? { by } : {}),
    ...(bypass ? { bypass } : {})
  };
};

const parsed = (text: string | null | undefined): MaintenanceState => {
  if (!text) {
    return NOT_UNDER_MAINTENANCE;
  }

  try {
    return stateOf(JSON.parse(text));
  } catch {
    return NOT_UNDER_MAINTENANCE;
  }
};

/** In the Redis every replica shares, under its prefix (`plitzi:maintenance`). */
export const redisMaintenance = (redis: RedisConnection): MaintenanceStore => {
  const key = `${redisPrefixOf(redis)}maintenance`;
  const client = () => {
    const connected = redis.client();
    if (!connected) {
      throw new Error(`Maintenance is kept in Redis (${key}), which is not connected`);
    }

    return connected;
  };

  return {
    where: `redis ${key}`,
    read: async () => parsed(await client().get(key)),
    write: async state => {
      await (state.on ? client().set(key, JSON.stringify(state)) : client().del(key));
    }
  };
};

/** In a file, for a deployment of one process — written whole, through a rename, so a reader never sees half of it. */
export const fileMaintenance = (file: string = MAINTENANCE_FILE): MaintenanceStore => ({
  where: `file ${file}`,
  read: async () => {
    try {
      return parsed(await readFile(file, 'utf8'));
    } catch {
      return NOT_UNDER_MAINTENANCE;
    }
  },
  write: async state => {
    await mkdir(path.dirname(file), { recursive: true });
    const next = `${file}.${String(process.pid)}.tmp`;
    await writeFile(next, `${JSON.stringify(state, null, 2)}\n`);
    await rename(next, file);
  }
});

const hashed = (token: string): string => createHash('sha256').update(token).digest('hex');

/**
 * The environment variables that put a deployment under maintenance as it starts, whatever its store says: what a
 * deployment with no way to reach its Redis from outside does — an ECS task, a Cloud Run service, a Kubernetes
 * Deployment — set, and every role restarted. `PLITZI_MAINTENANCE` is `on` or `off`; the rest is optional.
 */
export const MAINTENANCE_ENV = {
  on: 'PLITZI_MAINTENANCE',
  message: 'PLITZI_MAINTENANCE_MESSAGE',
  /** An ISO date and time: a while from now (`2h`) would be counted again from each replica's start. */
  until: 'PLITZI_MAINTENANCE_UNTIL',
  /** The operator's way through — none, where it is left out. */
  token: 'PLITZI_MAINTENANCE_TOKEN'
} as const;

const SAID_ON = new Set(['on', 'true', '1', 'yes']);
const SAID_OFF = new Set(['', 'off', 'false', '0', 'no']);

/**
 * The maintenance a deployment's environment sets (`MAINTENANCE_ENV`), or nothing. A value that is neither on nor off is
 * refused, naming what to write: a deployment told something it cannot read must not start as though told nothing.
 */
export const maintenanceFromEnv = (
  env: Readonly<Record<string, string | undefined>>
): (MaintenanceState & { on: true }) | undefined => {
  const said = (name: string): string | undefined => {
    const value = env[name]?.trim();

    return value ? value : undefined;
  };
  const asked = said(MAINTENANCE_ENV.on)?.toLowerCase() ?? '';
  if (SAID_OFF.has(asked)) {
    return undefined;
  }

  if (!SAID_ON.has(asked)) {
    throw new Error(
      `${MAINTENANCE_ENV.on} is "${env[MAINTENANCE_ENV.on] ?? ''}": write on, or off — or leave it unset — for the deployment to start`
    );
  }

  const message = said(MAINTENANCE_ENV.message);
  const until = said(MAINTENANCE_ENV.until);
  const token = said(MAINTENANCE_ENV.token);

  return {
    on: true,
    ...maintenanceBegun({
      ...(message ? { message } : {}),
      ...(until ? { until } : {}),
      by: MAINTENANCE_ENV.on
    }),
    ...(token ? { bypass: hashed(token) } : {})
  };
};

/** A maintenance the environment set: read as it is, and never written — it ends when the roles restart without it. */
export const fixedMaintenance = (state: MaintenanceState & { on: true }): MaintenanceStore => {
  const fixed = `Set by the deployment's environment (${MAINTENANCE_ENV.on}=on): it ends when every role restarts without it — set ${MAINTENANCE_ENV.on}=off, or remove it, and deploy again.`;

  return {
    where: `environment variable ${MAINTENANCE_ENV.on}`,
    fixed,
    read: () => Promise.resolve(state),
    write: () => Promise.reject(new Error(fixed))
  };
};

/**
 * The deployment's: what its environment sets (`MAINTENANCE_ENV`) above all — else its Redis where it has one, every
 * replica reading it, else a file beside it.
 */
export const maintenanceStoreFor = (options: {
  redis?: RedisConnection;
  file?: string;
  /** Where `PLITZI_MAINTENANCE` is read: the process's own environment unless given. */
  env?: Readonly<Record<string, string | undefined>>;
}): MaintenanceStore => {
  const fixed = maintenanceFromEnv(options.env ?? process.env);
  if (fixed) {
    return fixedMaintenance(fixed);
  }

  return options.redis ? redisMaintenance(options.redis) : fileMaintenance(options.file);
};

/** Whether `token` is the operator's of this maintenance. */
export const isBypass = (state: MaintenanceState, token: string | undefined): boolean => {
  if (!state.on || !state.bypass || !token) {
    return false;
  }

  const given = Buffer.from(hashed(token));
  const kept = Buffer.from(state.bypass);

  return given.length === kept.length && timingSafeEqual(given, kept);
};

/**
 * Puts the deployment under maintenance and answers the operator's token — said once, kept only hashed — that lets
 * them through (`?plitzi-maintenance=<token>`, then a cookie; or the `x-plitzi-maintenance` header).
 */
const A_WHILE = /^(\d+)\s*(m|min|h|d)$/i;
const UNIT_MS: Record<string, number> = { m: 60_000, min: 60_000, h: 3_600_000, d: 86_400_000 };

/**
 * When a maintenance is expected to end, ISO: a date and time (`2026-12-06T10:00:00Z`) or a while from `now` — `30m`,
 * `2h`, `1d`. Refused otherwise, saying both forms.
 */
export const maintenanceEndOf = (said: string, now: number = Date.now()): string => {
  const text = said.trim();
  const awhile = A_WHILE.exec(text);
  if (awhile) {
    return new Date(now + Number(awhile[1]) * UNIT_MS[awhile[2].toLowerCase()]).toISOString();
  }

  const at = Date.parse(text);
  if (Number.isNaN(at)) {
    throw new Error(
      `Maintenance's end is a date and time (ISO, 2026-12-06T10:00:00Z) or a while from now (30m, 2h, 1d), not "${said}"`
    );
  }

  return new Date(at).toISOString();
};

/** What a maintenance is told as it begins: what visitors read, when it is expected to end, and who began it. */
export type MaintenanceDetails = { message?: string; until?: string; by?: string };

/**
 * A maintenance begun now, as it is kept — the deployment's or a space's: since now, until when it is expected to
 * end, what it says and who began it. Refuses an end that is no date and time, saying the form it takes.
 */
export const maintenanceBegun = (
  details: MaintenanceDetails = {}
): { since: string; until?: string; message?: string; by?: string } => {
  const now = Date.now();
  const until = details.until ? maintenanceEndOf(details.until, now) : undefined;

  return {
    since: new Date(now).toISOString(),
    ...(until ? { until } : {}),
    ...(details.message ? { message: details.message } : {}),
    ...(details.by ? { by: details.by } : {})
  };
};

/**
 * The deployment's maintenance begun now, with the operator's token — said once and kept only hashed — that lets them
 * look at the release before it opens.
 */
export const openMaintenance = (
  details: MaintenanceDetails = {}
): { opened: ReturnType<typeof maintenanceBegun> & { bypass: string }; token: string } => {
  const begun = maintenanceBegun(details);
  const token = randomBytes(24).toString('base64url');

  return { opened: { ...begun, bypass: hashed(token) }, token };
};

export const beginMaintenance = async (
  store: MaintenanceStore,
  details: MaintenanceDetails = {}
): Promise<{ state: MaintenanceState; token: string }> => {
  const { opened, token } = openMaintenance(details);
  const state: MaintenanceState = { on: true, ...opened };
  await store.write(state);

  return { state, token };
};

/** Ends it: every replica serves again within the watch's interval. */
export const endMaintenance = (store: MaintenanceStore): Promise<void> => store.write(NOT_UNDER_MAINTENANCE);
