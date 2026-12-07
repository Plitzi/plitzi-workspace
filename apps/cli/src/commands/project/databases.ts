import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { isRecord } from '@plitzi/sdk-shared/helpers';
import { projectMark } from '@plitzi/sdk-shared/project';

import { installedOf } from './installed';
import { readHealth, recordedServer } from '../../browser';
import { markOf } from '../../browser/health';

/**
 * The database schemas a project's server keeps — the account store's, the job queue's — against what the packages
 * installed in the project now migrate them to. A store says where it stands at the server's `/health` (`schemas`,
 * `@plitzi/sdk-kernel/schemas`), and the installed release says what it needs (each package's `schemas`, a constant
 * with no driver behind it): what `plitzi upgrade` and `plitzi doctor` tell a developer about the databases, so an
 * upgrade is never found out by its first "Unknown column".
 */

interface KnownSchema {
  /** What it keeps, as a person reads it. */
  what: string;
  /** The package export whose constant says the version a release needs, and that constant's name. */
  versionFrom: string;
  versionName: string;
  /** What a person runs for the SQL, where the deployment applies it itself. */
  statements: (fromVersion: number) => string;
}

const KNOWN: Record<string, KnownSchema> = {
  'sdk-server-auth': {
    what: 'the accounts and sessions (MySQL)',
    versionFrom: '@plitzi/sdk-kernel/schemas',
    versionName: 'AUTH_SCHEMA_VERSION',
    statements: from => `mysqlSchemaStatements(tablePrefix, ${String(from)}) from @plitzi/sdk-kernel/mysql`
  },
  'sdk-actions-jobs': {
    what: 'the job queue and its kv (MySQL)',
    versionFrom: '@plitzi/sdk-actions/schemas',
    versionName: 'JOB_SCHEMA_VERSION',
    statements: from => `mysqlJobSchemaStatements(tablePrefix, ${String(from)}) from @plitzi/sdk-actions/mysql`
  }
};

/** One schema as a running server says it at `/health`. */
export interface ServedSchema {
  component: string;
  version: number;
  latest: number;
  migrates: boolean;
}

/** A schema the installed packages need ahead of where the running server's database is. */
export interface PendingSchema {
  component: string;
  what: string;
  /** The server that keeps it, by its port. */
  port: number;
  at: number;
  needs: number;
  /** Whether its store migrates it itself as the server starts — then a restart is all it takes. */
  migrates: boolean;
  /** What to apply first, where it does not. */
  apply?: string;
}

const servedSchemaOf = (value: unknown): ServedSchema | undefined =>
  isRecord(value) &&
  typeof value.component === 'string' &&
  typeof value.version === 'number' &&
  typeof value.latest === 'number' &&
  typeof value.migrates === 'boolean'
    ? { component: value.component, version: value.version, latest: value.latest, migrates: value.migrates }
    : undefined;

/** What a server's `/health` says of its schemas: none for a server that keeps none, or an older one that does not say. */
export const schemasOf = (health: unknown): ServedSchema[] =>
  isRecord(health) && Array.isArray(health.schemas)
    ? health.schemas.flatMap(each => {
        const schema = servedSchemaOf(each);

        return schema ? [schema] : [];
      })
    : [];

/**
 * The version each known schema needs in the packages installed in the project now, read from each package's
 * `schemas` — a package not installed, or a release from before it said, is left out.
 */
export const installedSchemaVersions = async (root: string): Promise<Record<string, number>> => {
  const requireHere = createRequire(path.join(root, 'package.json'));
  const entries = await Promise.all(
    Object.entries(KNOWN).map(async ([component, known]): Promise<[string, number][]> => {
      try {
        const module: unknown = await import(pathToFileURL(requireHere.resolve(known.versionFrom)).href);
        const version = isRecord(module) ? module[known.versionName] : undefined;

        return typeof version === 'number' ? [[component, version]] : [];
      } catch {
        return [];
      }
    })
  );

  return Object.fromEntries(entries.flat());
};

/** Each schema a server of this project keeps whose database is behind what the installed packages need. */
export const pendingFrom = (
  served: { port: number; schemas: ServedSchema[] }[],
  installed: Record<string, number>
): PendingSchema[] =>
  served.flatMap(({ port, schemas }) =>
    schemas.flatMap((schema): PendingSchema[] => {
      const needs = Math.max(installed[schema.component] ?? 0, schema.latest);
      if (schema.version >= needs) {
        return [];
      }

      // A schema this CLI is too old to name is said by its component.
      const known = Object.hasOwn(KNOWN, schema.component) ? KNOWN[schema.component] : undefined;

      return [
        {
          component: schema.component,
          what: known?.what ?? schema.component,
          port,
          at: schema.version,
          needs,
          migrates: schema.migrates,
          ...(schema.migrates
            ? {}
            : {
                apply:
                  known?.statements(schema.version) ?? `the ${schema.component} steps since ${String(schema.version)}`
              })
        }
      ];
    })
  );

/** How long a server is waited for: one that does not answer in it is taken as not running, never waited out. */
const HEALTH_WAIT_MS = 2000;

const answerOf = (origin: string): Promise<unknown> =>
  Promise.race([
    readHealth(origin),
    new Promise<null>(resolve => {
      setTimeout(() => resolve(null), HEALTH_WAIT_MS).unref();
    })
  ]);

/**
 * A running server started before the packages under it changed: what it runs is in its memory, and stays there until
 * it restarts — its pages drawn with the old packages and hydrated by the new ones the browser loads, which fails as
 * if a fix were half done. `runs` and `installed` are `@plitzi/sdk-server`'s versions (every `@plitzi` package
 * releases at one).
 */
export type StaleServer = { port: number; runs: string; installed: string };

/** The version a `/health` answer says its server runs (`v0.39.35`) — none from a server that does not say. */
export const runningVersionOf = (health: unknown): string | undefined => {
  const version = isRecord(health) && typeof health.Version === 'string' ? health.Version : undefined;

  return version && version !== 'unknown' ? version.replace(/^v/, '') : undefined;
};

/** The server is stale when it says a version and the project now holds another. */
export const staleServerOf = (
  port: number,
  health: unknown,
  installed: string | undefined
): StaleServer | undefined => {
  const runs = runningVersionOf(health);

  return runs !== undefined && installed !== undefined && runs !== installed ? { port, runs, installed } : undefined;
};

/** What to do about a stale server, in a line. */
export const staleText = ({ port, runs, installed }: StaleServer): string =>
  `the server on :${String(port)} runs ${runs} and ${installed} is installed: restart it — until then it draws its pages with the old packages, and a page the browser hydrates with the new ones fails`;

/**
 * The schemas this project's running server keeps, against the packages installed now — and whether it runs those
 * packages at all (`stale`). Found where its last start recorded it (`tmp/dev-server.json`) and asked once, briefly —
 * and only if it says it serves this folder: no record, no answer or another folder's server is no server to read.
 */
export const pendingSchemas = async (
  root: string
): Promise<{ servers: number; pending: PendingSchema[]; stale?: StaleServer }> => {
  const server = await recordedServer(root);
  const origin = server.url ?? (server.port === undefined ? undefined : `http://127.0.0.1:${String(server.port)}`);
  if (origin === undefined) {
    return { servers: 0, pending: [] };
  }

  const health = await answerOf(origin);
  if (markOf(health) !== projectMark(root)) {
    return { servers: 0, pending: [] };
  }

  const port = server.port ?? Number(new URL(origin).port);
  const stale = staleServerOf(port, health, (await installedOf(root, '@plitzi/sdk-server'))?.version);

  return {
    servers: 1,
    pending: pendingFrom([{ port, schemas: schemasOf(health) }], await installedSchemaVersions(root)),
    ...(stale ? { stale } : {})
  };
};

/** What to do about one, in a line: restart, where the server migrates it itself; apply its SQL first, where not. */
export const pendingText = (pending: PendingSchema): string =>
  pending.migrates
    ? `${pending.what}: version ${String(pending.at)} → ${String(pending.needs)}, migrated by the server as it starts — restart the one on :${String(pending.port)}`
    : `${pending.what}: version ${String(pending.at)} → ${String(pending.needs)}, migrated by you — apply ${pending.apply ?? ''} before restarting the one on :${String(pending.port)}; it refuses to start until then`;
