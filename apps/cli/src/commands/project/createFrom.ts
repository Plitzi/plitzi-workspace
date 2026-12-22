import fs from 'node:fs/promises';
import path from 'node:path';

import chalk from 'chalk';

import { BRANCHES_FROM, branchNameOf, isBranchDocumentsKey, isBranchName } from '@plitzi/sdk-shared/branches';
import { isRecord } from '@plitzi/sdk-shared/helpers';

import { projectFormatter } from './projectFormatter';
import { digestsOnDisk, writeOrigin } from './spaceOrigin';
import { authorizedRequest } from '../../account/session';
import { FUNCTIONS_DIR } from '../../scaffold/paths';
import { signedIn, whoIs } from '../account/account';
import { writeFunctionsState } from '../functions/functions';
import { fail } from '../shared/terminal';

import type { Connection } from '../../account/connection';
import type { Outcome } from '../../account/session';
import type { ProjectFromSpace } from '../../scaffold/fromSpace';
import type { SpaceExport } from '@plitzi/sdk-shared/source';

/**
 * `plitzi create --from <space>`: the space as Plitzi keeps it (docs/en/projects-from-spaces.md), asked for as the person — who must be able
 * to change it — and the files of it the project serves itself, fetched once.
 */

/** What the platform answered is an export: of the format this CLI writes, with every part it reads. */
const isExport = (value: unknown): value is SpaceExport =>
  isRecord(value) &&
  value.format === 1 &&
  isRecord(value.space) &&
  isRecord(value.version) &&
  isRecord(value.source) &&
  isRecord(value.builtOnly) &&
  isRecord(value.report) &&
  isRecord(value.functions) &&
  isRecord(value.data) &&
  Array.isArray(value.actions) &&
  Array.isArray(value.assets) &&
  Array.isArray(value.visitorRoles) &&
  Array.isArray(value.tenants);

/**
 * Which version of a space: the draft (`main`), a published environment's snapshot — its latest unless pinned — or a
 * branch of the draft, named apart (`branch`): a branch is never an environment.
 */
export type SpaceVersionAsked = { environment: string; branch?: string; revision?: number };

/**
 * Why `--environment` and `--branch` cannot be taken as given, or nothing: a branch is named apart (`--branch`), never
 * as an environment, and is made from `main`.
 */
export const branchOptionRefusal = (environment: string, branch: string | undefined): string | undefined => {
  if (isBranchDocumentsKey(environment)) {
    return `A branch is not an environment: name it apart — --branch ${branchNameOf(environment)}.`;
  }

  if (branch === undefined) {
    return undefined;
  }

  const asked: string = branch;
  if (!isBranchName(asked)) {
    return `--branch takes a branch's name — lowercase words with dashes, as the builder's Branches panel shows it — not "${branch}".`;
  }

  return (BRANCHES_FROM as readonly string[]).includes(environment)
    ? undefined
    : `A branch is made from ${BRANCHES_FROM.join(' or ')}: leave --environment out with --branch.`;
};

/** How a version is said: `the draft`, `the branch spring-menu`, `production (latest)`, `production r3`. */
export const versionLabel = ({ environment, branch, revision }: SpaceVersionAsked): string => {
  if (branch !== undefined) {
    return `the branch ${branch}`;
  }

  if (environment === 'main') {
    return 'the draft';
  }

  return revision ? `${environment} r${String(revision)}` : `${environment} (latest)`;
};

/**
 * A version of the space named — its id or its permanent URL — put together as a project, asked for on a connection that
 * is signed in: the export, or why not in words. `name` is what the space is called in them.
 */
export const requestExport = async (
  connection: Connection,
  from: string,
  { source, version, name = from }: { source: 'local' | 'cloud'; version: SpaceVersionAsked; name?: string }
): Promise<Outcome<SpaceExport>> => {
  const query = new URLSearchParams({
    source,
    environment: version.environment,
    ...(version.branch === undefined ? {} : { branch: version.branch }),
    ...(version.revision ? { revision: String(version.revision) } : {})
  });
  const answered = await authorizedRequest<unknown>(
    connection,
    `/spaces/${encodeURIComponent(from)}/export?${query.toString()}`
  );
  if (!answered.ok) {
    return answered;
  }

  const { status, data } = answered.value.reply;
  if (status === 200 && isExport(data)) {
    return { ok: true, value: data };
  }

  const said = isRecord(data) && typeof data.error === 'string' ? data.error : undefined;
  if (status === 404) {
    // A space that is there and not this account's reads as none: who is signed in is the way out, said — a run's
    // lead read "Space not found", signed in as an account that was no member of the space's workspace.
    const who = await whoIs(connection);

    return {
      ok: false,
      code: 'missing',
      error: `No space you can reach is ${name}${who.ok ? ` — you are signed in as ${who.value}` : ''}${said ? ` (the platform said: ${said})` : ''}. One of another workspace is reached signed in as one of its members: plitzi logout, then plitzi login as one.`
    };
  }

  const why: Partial<Record<number, string>> = {
    403: `You may not take ${name} out: it takes being able to change it — its owner, an administrator or a writer.`
  };

  return {
    ok: false,
    code: status === 403 ? 'not-allowed' : 'refused-by-platform',
    error: why[status] ?? said ?? `The platform would not hand ${name} over (${String(status)}).`
  };
};

/**
 * A version of the space named put together as a project — signing in first when there is no session — or why not,
 * said and `undefined`. `name` is what it is called in what is printed: `from`, unless a pull names it by its id.
 */
export const fetchExport = async (
  api: string,
  from: string,
  { source, version, name = from }: { source: 'local' | 'cloud'; version: SpaceVersionAsked; name?: string }
): Promise<SpaceExport | undefined> => {
  const connection = await signedIn(api, `to take ${from} out of Plitzi`);
  if (!connection) {
    return undefined;
  }

  console.log(`\nTaking ${chalk.bold(name)} (${versionLabel(version)}) out of ${api}…`);
  const exported = await requestExport(connection, from, { source, version, name });
  if (!exported.ok) {
    fail(exported.code, exported.error);

    return undefined;
  }

  return exported.value;
};

/** A file of the space's CDN, fetched. */
export const download = async (url: string): Promise<Buffer> => {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(String(response.status));
  }

  return Buffer.from(await response.arrayBuffer());
};

/** Why a file could not be fetched, as the report says it. */
export const notFetched = (to: string, url: string, error: unknown): string =>
  `${to}: could not be fetched from ${url} (${error instanceof Error ? error.message : String(error)})`;

/** The project's binary files written, and the space's files fetched from its CDN into the project to be served by it. */
export const writeFromSpace = async (target: string, project: ProjectFromSpace): Promise<string[]> => {
  for (const [file, base64] of Object.entries(project.binaries)) {
    await fs.mkdir(path.dirname(path.join(target, file)), { recursive: true });
    await fs.writeFile(path.join(target, file), Buffer.from(base64, 'base64'));
  }

  const missing: string[] = [];
  for (const { url, to } of project.downloads) {
    try {
      const bytes = await download(url);
      await fs.mkdir(path.dirname(path.join(target, to)), { recursive: true });
      await fs.writeFile(path.join(target, to), bytes);
    } catch (error) {
      missing.push(notFetched(to, url, error));
    }
  }

  return missing;
};

/** The space's functions as they are on disk: what `plitzi space push functions` compares the project's with. */
export const functionsOnDisk = async (root: string, project: ProjectFromSpace): Promise<Record<string, string>> =>
  Object.fromEntries(
    await Promise.all(
      Object.keys(project.functions.files).map(
        async file => [file, await fs.readFile(path.join(root, FUNCTIONS_DIR, file), 'utf-8')] as const
      )
    )
  );

/**
 * What the project was given, recorded once it is on disk as it will stay — installed and formatted — so `plitzi space pull`
 * tells what changed here from what changed on the space; and its functions as a pulled working copy, so `plitzi space
 * push functions` sends them back to the space they came from.
 */
export const recordOrigin = async (
  root: string,
  {
    api,
    exported,
    source,
    pinned,
    project
  }: {
    api: string;
    exported: SpaceExport;
    source: 'local' | 'cloud';
    /** Whether the revision was asked for: pinned, a pull keeps to it; not, it follows the environment's latest. */
    pinned: boolean;
    project: ProjectFromSpace;
  }
): Promise<void> => {
  const files = await digestsOnDisk(
    root,
    [...Object.keys(project.files), ...Object.keys(project.binaries), ...project.downloads.map(({ to }) => to)],
    await projectFormatter(root)
  );
  await writeOrigin(root, {
    format: 1,
    api,
    space: exported.space,
    source,
    version: {
      environment: exported.version.environment,
      ...(exported.version.branch === undefined ? {} : { branch: exported.version.branch }),
      ...(pinned ? { revision: exported.version.revision } : {})
    },
    ...(exported.draft ? { draft: exported.draft } : {}),
    files,
    downloads: Object.fromEntries(
      project.downloads.filter(({ to }) => Object.hasOwn(files, to)).map(({ url, to }) => [to, url])
    ),
    dependencies: project.dependencies,
    data: exported.data.version,
    ...(exported.instructions ? { instructions: exported.instructions.version } : {})
  });
  await writeFunctionsState(root, {
    space: exported.space.id,
    version: project.functions.version,
    files: await functionsOnDisk(root, project)
  });
};
