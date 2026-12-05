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

/** The deployment's: its Redis where it has one — every replica reads it — else a file beside it. */
export const maintenanceStoreFor = (options: { redis?: RedisConnection; file?: string }): MaintenanceStore =>
  options.redis ? redisMaintenance(options.redis) : fileMaintenance(options.file);

const hashed = (token: string): string => createHash('sha256').update(token).digest('hex');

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
/** What a maintenance is told as it begins: what visitors read, when it is expected to end, and who began it. */
export type MaintenanceDetails = { message?: string; until?: string; by?: string };

/**
 * A maintenance begun now, as it is kept — the deployment's or a space's: since now, until when it is expected to
 * end, what it says and who began it. Refuses an end that is no date and time, saying the form it takes.
 */
export const maintenanceBegun = (
  details: MaintenanceDetails = {}
): { since: string; until?: string; message?: string; by?: string } => {
  if (details.until !== undefined && Number.isNaN(Date.parse(details.until))) {
    throw new Error(`Maintenance's end is a date and time (ISO, 2026-12-06T10:00:00Z), not "${details.until}"`);
  }

  return {
    since: new Date().toISOString(),
    ...(details.until ? { until: new Date(details.until).toISOString() } : {}),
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
