import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import chalk from 'chalk';

import { authorSpace } from '@plitzi/sdk-authoring';
import { moduleProblem } from '@plitzi/sdk-authoring/node';
import { isRecord } from '@plitzi/sdk-shared/helpers';
import { SPACE_IMPORT_FORMAT } from '@plitzi/sdk-shared/source';

import { authorizedRequest } from '../../account/session';
import { projectRun } from '../../scaffold/packageManager';
import { ACTIONS_ENTRY, CONNECTORS_DIR, DATA_DIR, PUBLIC_DIR } from '../../scaffold/paths';
import { versionLabel } from '../project/createFrom';
import { PUBLIC_ASSETS_DIR, dataReadsOf, onItsCdn, projectDataFiles, tokenOf } from '../project/projectFiles';
import { loadProjectSpace } from '../project/projectSpace';
import { filesUnder } from '../shared/filesUnder';
import { fail } from '../shared/terminal';

import type { PushOutcome } from './pushOutcome';
import type { ConnectedSpace, Connection } from '../../account/connection';
import type { SpaceImport } from '@plitzi/sdk-shared/source';

/**
 * The space part of `plitzi space push`: the project's `src/space/`, authored as `npm run author` authors it, with the
 * server actions and connectors the project keeps — put back as the space's draft (`PUT /spaces/:id/import`).
 *
 * The actions are the ones the project serves: what `src/actions/index.ts` lists. The
 * connectors are the manifests in `src/connectors/`. A project without either keeps none of its own, and the space's
 * are left as they are.
 */

type Entries = { identifier: string; name: string }[];

/** The value of a JSON text; nothing when it is not one, which whoever reads it says as it says any other wrong value. */
const jsonOf = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

/** The JSON documents of a folder, by file: none when there is no such folder. */
const readJsonFolder = async (dir: string): Promise<{ file: string; value: unknown }[] | undefined> => {
  let files: string[];
  try {
    files = (await fs.readdir(dir)).filter(file => file.endsWith('.json')).sort();
  } catch {
    return undefined;
  }

  return Promise.all(
    files.map(async file => ({ file, value: jsonOf(await fs.readFile(path.join(dir, file), 'utf-8')) }))
  );
};

/** The project's server actions, as its `src/actions/index.ts` serves them — `undefined` when it has no such module. */
const projectActions = async (root: string): Promise<SpaceImport['actions'] | { problem: string }> => {
  const file = path.join(root, ACTIONS_ENTRY);
  try {
    await fs.access(file);
  } catch {
    return undefined;
  }

  let loaded: unknown;
  try {
    loaded = await import(pathToFileURL(file).href);
  } catch (error) {
    return { problem: moduleProblem(error, root) };
  }

  const listed = isRecord(loaded) ? loaded.actions : undefined;
  if (!Array.isArray(listed)) {
    return { problem: `${ACTIONS_ENTRY} exports no \`actions\` list: it is where the project’s actions are.` };
  }

  return listed.flatMap((entry: unknown) =>
    isRecord(entry) && typeof entry.id === 'string' && isRecord(entry.document)
      ? [
          {
            identifier: entry.id,
            name: typeof entry.document.name === 'string' ? entry.document.name : entry.id,
            document: entry.document
          }
        ]
      : []
  );
};

/**
 * The connectors in `src/connectors/`, one manifest a file — `undefined` when it holds none: a project that never had
 * any leaves the space's as they are, rather than removing one added in the builder since.
 */
const projectConnectors = async (root: string): Promise<SpaceImport['connectors'] | { problem: string }> => {
  const read = await readJsonFolder(path.join(root, CONNECTORS_DIR));
  if (!read || read.length === 0) {
    return undefined;
  }

  const broken = read.find(
    ({ value }) => !isRecord(value) || typeof value.id !== 'string' || !isRecord(value.manifest)
  );

  return broken
    ? { problem: `${CONNECTORS_DIR}/${broken.file} is not a connector: { "id", "name", "manifest" }.` }
    : read.flatMap(({ value }) =>
        isRecord(value) && typeof value.id === 'string' && isRecord(value.manifest)
          ? [
              {
                identifier: value.id,
                name: typeof value.name === 'string' ? value.name : value.id,
                manifest: value.manifest
              }
            ]
          : []
      );
};

const count = (entries: Entries | undefined, noun: string): string =>
  entries ? `${String(entries.length)} ${noun}${entries.length === 1 ? '' : 's'}` : `the space’s ${noun}s as they are`;

export type SpacePush = { outcome: PushOutcome; draft?: string };

/**
 * What of the space would not reach Plitzi with it, said before it is sent — never left to be found on a page that
 * renders empty there:
 * - a provider reading a file of the project's data (`/data/…`) that `src/data/` does not hold: `plitzi space push` sends
 *   the data there is, and there is none of that file;
 * - a file of `public/` the space names that is not on its CDN: only `public/assets/` goes there (the `files` part),
 *   and Plitzi serves no project's `public/`.
 */
const notCarried = async (
  root: string,
  text: string,
  documents: SpaceImport['documents'],
  downloads: Readonly<Record<string, string>>
): Promise<string[]> => {
  const held = new Set(await projectDataFiles(root));
  const reads = dataReadsOf(documents.schema.flat)
    .filter(read => !held.has(`${DATA_DIR}/${read.file}`))
    .map(read => `${read.elementId} reads ${read.query}`);
  const carried = new Set(Object.keys(downloads));
  const named = (await filesUnder(root, `${PUBLIC_DIR}/`)).filter(
    file => !carried.has(file) && !file.endsWith('.gitkeep') && tokenOf(file.slice(PUBLIC_DIR.length)).test(text)
  );
  const assets = named.filter(file => file.startsWith(`${PUBLIC_ASSETS_DIR}/`));
  const elsewhere = named.filter(file => !file.startsWith(`${PUBLIC_ASSETS_DIR}/`));

  return [
    ...(reads.length > 0
      ? [
          `These read data ${DATA_DIR}/ does not hold, so they read nothing on Plitzi: ${reads.join(', ')}. ` +
            `Add the files to ${DATA_DIR}/ and push the data part.`
        ]
      : []),
    ...(assets.length > 0
      ? [
          `These files of ${PUBLIC_ASSETS_DIR}/ are not on the space's CDN yet, so the space names files Plitzi does not serve: ${assets.join(', ')}. ` +
            'Push the files part with it (plitzi space push files space).'
        ]
      : []),
    ...(elsewhere.length > 0
      ? [
          `Only ${PUBLIC_ASSETS_DIR}/ goes to the space's CDN, so the space names files Plitzi does not serve: ${elsewhere.join(', ')}. ` +
            `Move them under ${PUBLIC_ASSETS_DIR}/ and name them there, or keep them self-hosted.`
        ]
      : [])
  ];
};

/** What the space part of a push sends: the space authored, and the project's server actions and connectors. */
export type SpaceParts = Pick<SpaceImport, 'documents' | 'actions' | 'connectors'>;

/**
 * The space part, made before anything of a push is sent: the project's functions went up first, and only then was the
 * push refused, saying that nothing had been. `undefined` when the project does not make one, said why.
 */
export const spacePartsOf = async (root: string): Promise<SpaceParts | undefined> => {
  const refuse = (said: string): undefined => {
    fail('does-not-build', said);

    return undefined;
  };
  const project = await loadProjectSpace(root);
  if ('problem' in project) {
    return refuse(`The space does not load, so nothing was pushed:\n${project.problem}`);
  }

  let documents: SpaceImport['documents'];
  try {
    const { schema, style } = authorSpace(project.space, project.authoring);
    documents = { schema, style };
  } catch (error) {
    return refuse(
      `The space does not author, so nothing was pushed — ${projectRun('author')} says why:\n${String(error instanceof Error ? error.message : error)}`
    );
  }

  const [actions, connectors] = await Promise.all([projectActions(root), projectConnectors(root)]);
  if (actions && 'problem' in actions) {
    return refuse(`Nothing was pushed: ${actions.problem}`);
  }

  if (connectors && 'problem' in connectors) {
    return refuse(`Nothing was pushed: ${connectors.problem}`);
  }

  return { documents, ...(actions ? { actions } : {}), ...(connectors ? { connectors } : {}) };
};

/**
 * The project's space sent as the draft of the space the connection works in: refused when the draft moved on since
 * `base` (the draft the project last had), or — with no base — when the space holds work of its own; `force` takes it
 * anyway.
 */
export const pushSpaceOf = async (
  root: string,
  connection: Connection,
  space: ConnectedSpace,
  {
    parts,
    base,
    force,
    downloads,
    branch
  }: {
    /** What is sent, made before anything of the push was (`spacePartsOf`). */
    parts: SpaceParts;
    base: string | null;
    force: boolean;
    /** The branch of the draft the project follows, by name — a draft of its own, which takes the design alone. */
    branch?: string;
    /** What the project took from the space's CDN, by where it put it: what its paths are put back as. */
    downloads: Readonly<Record<string, string>>;
  }
): Promise<SpacePush> => {
  const sent: SpaceImport = {
    format: SPACE_IMPORT_FORMAT,
    ...parts,
    base,
    force,
    ...(branch === undefined ? {} : { branch })
  };
  const body = onItsCdn(JSON.stringify(sent), downloads);
  for (const warning of await notCarried(root, body, parts.documents, downloads)) {
    console.log(chalk.yellow(warning));
  }

  const answered = await authorizedRequest<{
    ok?: boolean;
    changed?: boolean;
    draft?: string;
    unled?: string[];
    refusal?: { code?: string; error?: string };
    problems?: string[];
    error?: string;
  }>(connection, `/spaces/${String(space.id)}/import`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body
  });
  if (!answered.ok) {
    fail(answered.code, answered.error);

    return { outcome: 'failed' };
  }

  const { status, data } = answered.value.reply;
  const where =
    branch === undefined
      ? `${space.name}’s draft`
      : `${versionLabel({ environment: 'main', branch })} of ${space.name}`;
  if (status === 409 && data.refusal?.code === 'NOT_ON_A_BRANCH') {
    fail(
      'not-on-a-branch',
      `${data.refusal.error ?? 'A branch carries the design alone.'}\n` +
        'Keep the project’s actions, connectors, flags and settings as the draft has them, and change them from a project that follows the draft.'
    );

    return { outcome: 'failed' };
  }

  if (status === 409) {
    fail(
      data.refusal?.code === 'DRAFT_NOT_EMPTY' ? 'exists' : 'changed-since',
      data.refusal?.code === 'DRAFT_NOT_EMPTY'
        ? `${space.name} already holds work of its own, and this project never had it: pushing would replace it.\n` +
            `Take it out first (plitzi create --from ${space.permanentUrl}), or pass --force to replace it with this project.`
        : `${where} changed since this project last had it — in the builder, or from another copy.\n` +
            'Pull first (plitzi space pull) and push again, or pass --force to replace it with this project.'
    );

    return { outcome: 'failed' };
  }

  if (status === 422 && data.problems) {
    fail(
      'refused-by-platform',
      `${space.name} would not take the space as it is:${data.problems.map(problem => `\n  ${problem}`).join('')}`
    );

    return { outcome: 'failed' };
  }

  if (status !== 200 || !data.draft) {
    fail('refused-by-platform', data.error ?? `The space was not pushed (${String(status)}).`);

    return { outcome: 'failed' };
  }

  if (!data.changed) {
    return { outcome: 'unchanged', draft: data.draft };
  }

  console.log(
    chalk.green(
      branch === undefined
        ? `The space is ${where} now — its pages and styles, ${count(sent.actions, 'action')}, ` +
            `${count(sent.connectors, 'connector')}.`
        : `The space’s pages and styles are ${where} now.`
    ) + chalk.dim(' Any builder open on it shows it now.')
  );
  if (data.unled && data.unled.length > 0) {
    console.log(
      chalk.yellow(
        `No page is at ${data.unled.join(', ')} any more, and links to ${data.unled.length === 1 ? 'it' : 'them'} show the 404 page. ` +
          'Keep them working with `redirects` on the space: [{ from: "/old-address", to: "page-id" }].'
      )
    );
  }

  return { outcome: 'pushed', draft: data.draft };
};
