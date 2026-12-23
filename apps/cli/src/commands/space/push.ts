import fs from 'node:fs/promises';
import path from 'node:path';

import chalk from 'chalk';

import { elementEntry, pluginTypeOf } from '@plitzi/sdk-shared/project';

import { pushPlugin } from './pushPlugin';
import { pushDataOf, pushFilesOf, pushInstructionsOf } from './pushProjectFiles';
import { spacePartsOf, pushSpaceOf } from './pushSpace';
import { packSource } from '../../pack/source';
import { projectEntries, projectFromSpace } from '../../scaffold/fromSpace';
import { DATA_DIR, FUNCTIONS_DIR, SKILLS_DIR, SPACE_DIR, SPACE_ENTRY, SPACE_NOTES } from '../../scaffold/paths';
import { apiFor, connectToSpace, signedIn } from '../account/account';
import { functionsChange, pushFunctionsOf } from '../functions/functions';
import { elementFolders } from '../plugin/packPlugin';
import { chooseTarget, listCdns } from '../plugin/uploadPlugin';
import { requestExport, versionLabel } from '../project/createFrom';
import { findProject, readPackageJson } from '../project/existingProject';
import {
  isInstructionsFile,
  PUBLIC_ASSETS_DIR,
  projectAssetFiles,
  projectDataFiles,
  projectInstructionsFiles
} from '../project/projectFiles';
import { projectFormatter } from '../project/projectFormatter';
import {
  digest,
  digestsOf,
  givenFiles,
  isSpaceFile,
  readOrigin,
  SPACE_FOLDERS,
  writeOrigin
} from '../project/spaceOrigin';
import { DEFAULT_RUNTIME_ENTRY, pushRuntimeOf } from '../runtime/runtime';
import { askChecks } from '../shared/askChecks';
import { sayDryRun } from '../shared/dryRun';
import { filesUnder } from '../shared/filesUnder';
import { atTerminal, fail } from '../shared/terminal';

import type { PushOutcome } from './pushOutcome';
import type { ConnectedSpace, Connection } from '../../account/connection';
import type { AccountOptions } from '../account/account';
import type { Target } from '../plugin/uploadPlugin';
import type { Formatter } from '../project/projectFormatter';
import type { SpaceOrigin } from '../project/spaceOrigin';
import type { DryRunOptions } from '../shared/dryRun';
import type { SourceSnapshotKind, SpaceExport } from '@plitzi/sdk-shared/source';

/**
 * `plitzi space push`: the project put back on the space it works with — the way back of `plitzi space pull`
 * (docs/en/projects-from-spaces.md). Whatever changed since the project last had the space, or the parts named:
 *
 * - `plugins` — each plugin whose source changed, packed and uploaded to the space's CDN, as `plitzi plugin upload`;
 * - `functions` — `src/functions/`, built and checked on the platform (`pushFunctionsOf`);
 * - `runtime` — the runtime module, packed (`pushRuntimeOf`);
 * - `instructions` — what the space tells its agents: `SPACE.md` and the skills in `.claude/skills/space-*`;
 * - `space` — the pages, styles, actions and connectors, as the space's draft.
 *
 * In that order: the pages name the plugins' elements and the actions name the functions' tasks, so what is named goes
 * up before what names it. A part that fails stops the push there.
 *
 * Always to the space the CLI is connected to, which must be the one the project came from; always the draft, never a
 * published environment. A draft edited in the builder since the project last had it is never replaced unseen: the push
 * is refused, and `--force` replaces it.
 */

export const PUSH_PARTS = ['space', 'functions', 'data', 'runtime', 'plugins', 'files', 'instructions'] as const;

export type PushPart = (typeof PUSH_PARTS)[number];

/** Where each part is looked for, said when one asked is not there. */
const WHERE_PART: Readonly<Record<PushPart, string>> = {
  space: `${SPACE_DIR}/, its pages`,
  functions: `the files at the top of ${FUNCTIONS_DIR}/ (plitzi space pull functions brings the space's)`,
  data: `${DATA_DIR}/`,
  runtime: `its module at ${DEFAULT_RUNTIME_ENTRY} (plitzi runtime add writes one)`,
  plugins: 'a plugin of its own (plitzi plugin add)',
  files: `${PUBLIC_ASSETS_DIR}/`,
  instructions: `${SPACE_NOTES}, or a skill in ${SKILLS_DIR}/space-<name>/`
};

/** What goes up first: what the rest names — the files before the data and the pages that name their addresses. */
const ORDER: readonly PushPart[] = ['plugins', 'files', 'functions', 'data', 'runtime', 'instructions', 'space'];

export interface PushOptions extends AccountOptions, DryRunOptions {
  /** Replace the space's draft even when it moved on since the project last had it, or holds work of its own. */
  force?: boolean;
  /** Which of the space's CDNs a plugin goes to, and which bucket: asked for when there are several. */
  cdn?: string;
  bucket?: string;
}

/** One thing the project can send: a part, or one plugin. */
type Pushable =
  | { part: 'space' | 'functions'; label: string; changed: boolean }
  | { part: 'runtime'; label: string; changed: boolean; entry: string; files: string[] }
  | { part: 'plugins'; label: string; changed: boolean; folders: string[]; files: string[] }
  | { part: 'data' | 'files' | 'instructions'; label: string; changed: boolean; files: string[] };

const isPart = (value: string): value is PushPart => PUSH_PARTS.some(part => part === value);

const exists = async (file: string): Promise<boolean> => {
  try {
    await fs.access(file);

    return true;
  } catch {
    return false;
  }
};

/**
 * Whether any of the files changed since the project last had the space: one not recorded, or not as it was recorded —
 * formatting aside. Everything has, for a project that never had it.
 */
const changedSince = async (
  root: string,
  origin: SpaceOrigin | undefined,
  files: readonly string[],
  format: Formatter
): Promise<boolean> => {
  if (!origin) {
    return true;
  }

  for (const file of files) {
    const was = origin.files[file];
    const here = await digestsOf(root, file, format);
    if (!was || !here || (here.raw !== was && here.formatted !== was)) {
      return true;
    }
  }

  return false;
};

/** The project's files a build of the runtime or of a plugin is made of — none when that cannot be told. */
const closureOf = async (
  root: string,
  kind: SourceSnapshotKind,
  name: string,
  entries: string[]
): Promise<string[] | undefined> => {
  try {
    return Object.keys((await packSource({ root, kind, name, entries })).snapshot.files);
  } catch {
    return undefined;
  }
};

/**
 * What the project can send, and whether each changed since the project last had the space. The plugins are grouped as
 * the space keeps them — a plugin can be several elements — and an element folder the space has no plugin of is a
 * plugin of its own.
 */
const survey = async (
  root: string,
  {
    origin,
    source,
    before,
    spaceId,
    format
  }: {
    origin: SpaceOrigin | undefined;
    source: 'local' | 'cloud';
    before: SpaceExport | undefined;
    spaceId: number;
    format: Formatter;
  }
): Promise<Pushable[]> => {
  const found: Pushable[] = [];
  if (source === 'local' && (await exists(path.join(root, SPACE_ENTRY)))) {
    const files = (await Promise.all(SPACE_FOLDERS.map(folder => filesUnder(root, folder)))).flat();
    const gone = Object.keys(origin?.files ?? {}).some(file => isSpaceFile(file) && !files.includes(file));
    found.push({
      part: 'space',
      label: 'space — its pages, styles, actions and connectors',
      changed:
        gone ||
        (await changedSince(
          root,
          origin,
          files.filter(file => isSpaceFile(file)),
          format
        ))
    });
  }

  // The space's data, where the project's server reads it: `src/data/`, or what the project had of it and removed.
  const data = await projectDataFiles(root);
  const dataGone = Object.keys(origin?.files ?? {}).some(
    file => file.startsWith(`${DATA_DIR}/`) && !data.includes(file)
  );
  if (data.length > 0 || dataGone) {
    found.push({
      part: 'data',
      label: `data — ${DATA_DIR}/`,
      changed: dataGone || (await changedSince(root, origin, data, format)),
      files: data
    });
  }

  // What the space tells its agents: written here, or what the project had of it and removed.
  const instructions = await projectInstructionsFiles(root);
  const instructionsGone = Object.keys(origin?.files ?? {}).some(
    file => isInstructionsFile(file) && !instructions.includes(file)
  );
  if (instructions.length > 0 || instructionsGone) {
    found.push({
      part: 'instructions',
      label: `instructions — what agents are told: ${SPACE_NOTES} and the space's skills`,
      changed: instructionsGone || (await changedSince(root, origin, instructions, format)),
      files: instructions
    });
  }

  // The files its space serves from the CDN: what of `public/assets/` is new, or not what was recorded.
  const assets = await projectAssetFiles(root);
  const changedAssets: string[] = [];
  for (const file of assets) {
    const here = await digestsOf(root, file, format);
    const was = origin?.files[file];
    if (!was || !here || (here.raw !== was && here.formatted !== was)) {
      changedAssets.push(file);
    }
  }

  if (assets.length > 0) {
    found.push({
      part: 'files',
      label: `files — ${PUBLIC_ASSETS_DIR}/${changedAssets.length > 0 ? ` (${String(changedAssets.length)} changed)` : ''}`,
      changed: changedAssets.length > 0,
      files: changedAssets
    });
  }

  const functions = await functionsChange(root, spaceId);
  if (functions !== 'none') {
    found.push({ part: 'functions', label: `functions — ${FUNCTIONS_DIR}/`, changed: functions === 'changed' });
  }

  const entries = before && projectEntries(before);
  // Where the space's runtime is, as `plitzi runtime add` and `create --from` write it alike.
  if (await exists(path.join(root, DEFAULT_RUNTIME_ENTRY))) {
    const runtimeEntry = DEFAULT_RUNTIME_ENTRY;
    const entry = path.join(root, runtimeEntry);
    const files = await closureOf(root, 'runtime', 'runtime', [entry]);
    found.push({
      part: 'runtime',
      label: `runtime — ${runtimeEntry}`,
      changed: !files || (await changedSince(root, origin, files, format)),
      entry,
      files: files ?? []
    });
  }

  const folders = await elementFolders({ root });
  const grouped = (entries?.plugins ?? [])
    .map(({ type, entries: starts }) => ({
      type,
      folders: starts.map(start => path.join(root, path.dirname(start)))
    }))
    .filter(group => group.folders.every(folder => folders.includes(folder)));
  const alone = folders
    .filter(folder => !grouped.some(group => group.folders.includes(folder)))
    .map(folder => ({ type: pluginTypeOf(path.basename(folder)), folders: [folder] }));
  for (const { type, folders: group } of [...grouped, ...alone]) {
    const files = await closureOf(
      root,
      'plugin',
      type,
      group.flatMap(folder => elementEntry(folder) ?? [])
    );
    found.push({
      part: 'plugins',
      label: `plugin ${type} — ${group.map(folder => path.relative(root, folder)).join(', ')}`,
      changed: !files || (await changedSince(root, origin, files, format)),
      folders: group,
      files: files ?? []
    });
  }

  return found;
};

/**
 * What to send: the parts named; at a terminal, what the person ticks — what changed, ticked to begin with; with nobody
 * there, what changed. `undefined` when there is nothing to send, said why.
 */
const choose = async (found: Pushable[], asked: string[], spaceName: string): Promise<Pushable[] | undefined> => {
  if (asked.length > 0) {
    const unknown = asked.filter(part => !isPart(part));
    if (unknown.length > 0) {
      fail('bad-value', `plitzi space push sends ${PUSH_PARTS.join(', ')} — not ${unknown.join(', ')}.`);

      return undefined;
    }

    const missing = asked.filter(isPart).filter(part => !found.some(item => item.part === part));
    if (missing.length > 0) {
      fail(
        'missing',
        `This project has no ${missing.join(', ')} to push — ${missing.map(part => `${part}: ${WHERE_PART[part]}`).join('; ')}.`
      );

      return undefined;
    }

    return found.filter(item => asked.includes(item.part));
  }

  if (found.length === 0) {
    fail('missing', 'This project has nothing to push: no src/space/, src/functions/, runtime or plugin.');

    return undefined;
  }

  if (!atTerminal()) {
    return found.filter(item => item.changed);
  }

  const chosen = await askChecks(
    `What goes to ${spaceName}? Ticked: what changed since the project last had it.`,
    found.map(item => ({
      label: item.label,
      value: item,
      checked: item.changed,
      hint: item.changed ? 'changed' : 'unchanged'
    }))
  );
  if (!chosen) {
    console.log('Nothing was pushed.');
  }

  return chosen;
};

/**
 * The connection a push goes through: to the project's own space when it says one (`.plitzi/space.json`) — signed in,
 * never asked which space, the session reaching every space its person can — else the space the CLI works in. A dry run
 * of a project made with `create --from` opened the browser to choose a space before it said there was nothing to push.
 */
const pushConnection = async (
  options: AccountOptions,
  origin: SpaceOrigin | undefined
): Promise<Connection | undefined> => {
  if (!origin) {
    return connectToSpace(options, 'to push to');
  }

  const api = await apiFor({ ...options, api: options.api ?? origin.api });
  const signed = api === undefined ? undefined : await signedIn(api, `to push to ${origin.space.name}`);

  return signed && { ...signed, space: origin.space };
};

/**
 * `.plitzi/space.json` as the space now holds the project, so `plitzi space pull` compares with it from here on: the files of
 * the parts sent recorded as the space gives them back, the rest as they were — a page changed in the builder and not
 * pushed over is still the builder's change to the next pull. A project that never had the space records it whole.
 */
const recordPush = async (
  root: string,
  connection: Connection,
  space: ConnectedSpace,
  {
    origin,
    source,
    found,
    sent,
    draft,
    uploaded,
    dataVersion,
    instructionsVersion,
    branch
  }: {
    origin: SpaceOrigin | undefined;
    source: 'local' | 'cloud';
    /** Everything the project could send. */
    found: Pushable[];
    /** What the space now holds as the project does: what was sent, and the space part when it already did. */
    sent: Pushable[];
    draft: string | undefined;
    /** What this push put on the space's CDN, by the file's path in the project: its address there. */
    uploaded: Readonly<Record<string, string>>;
    /** The data's version, when this push sent it. */
    dataVersion: string | undefined;
    /** The same, of what the space tells its agents. */
    instructionsVersion: string | undefined;
    /** What was pushed to: the draft, or the branch of it the project follows. */
    branch: string | undefined;
  }
): Promise<void> => {
  const exported = await requestExport(connection, String(space.id), {
    source,
    version: { environment: 'main', ...(branch === undefined ? {} : { branch }) },
    name: space.name
  });
  if (!exported.ok) {
    console.log(
      chalk.yellow(
        `Pushed, but .plitzi/space.json is not brought up to date — ${exported.error}\n` +
          'The next plitzi space pull compares with what it recorded before.'
      )
    );

    return;
  }

  const format = await projectFormatter(root);
  const next = projectFromSpace(exported.value, source);
  const given = await givenFiles(next, format);
  const parts = new Set(sent.map(item => item.part));
  const codeOf = (items: Pushable[]): string[] =>
    items.flatMap(item => (item.part === 'runtime' || item.part === 'plugins' ? item.files : []));
  const built = new Set(codeOf(sent));
  // What builds are made of — the project's and the space's source tree, its packed runtime and built plugins — is
  // theirs; everything else the space gives, the space part's: its pages, actions and connectors, and the files around.
  const code = new Set([...codeOf(found), ...projectEntries(exported.value).files]);
  const downloads = new Set(Object.keys(origin?.downloads ?? {}));
  const isSent = (file: string): boolean => {
    if (!origin || built.has(file)) {
      return true;
    }

    if (file.startsWith(`${FUNCTIONS_DIR}/`)) {
      return parts.has('functions');
    }

    if (file.startsWith(`${DATA_DIR}/`)) {
      return parts.has('data');
    }

    if (isInstructionsFile(file)) {
      return parts.has('instructions');
    }

    return !code.has(file) && !file.startsWith('vendor/') && parts.has('space');
  };
  const files: Record<string, string> = Object.fromEntries(
    Object.entries(origin?.files ?? {}).filter(([file]) => downloads.has(file) || !isSent(file) || given.has(file))
  );
  given.forEach((bytes, file) => {
    if (isSent(file)) {
      files[file] = digest(bytes);
    }
  });
  // A push of the space makes the project's own files what the space is: recorded as the project has them, never as the
  // export writes the draft back — laid out its own way, a pull after a push called five files "changed here, kept".
  if (parts.has('space')) {
    const here = (await Promise.all(SPACE_FOLDERS.map(folder => filesUnder(root, folder)))).flat().filter(isSpaceFile);
    for (const file of Object.keys(files).filter(isSpaceFile)) {
      Reflect.deleteProperty(files, file);
    }

    for (const file of here) {
      const digests = await digestsOf(root, file, format);
      if (digests) {
        files[file] = digests.formatted;
      }
    }
  }

  // What went up to the CDN is what the space serves now: recorded as the project has it, at the address it took.
  for (const file of Object.keys(uploaded)) {
    const here = await digestsOf(root, file, format);
    if (here) {
      files[file] = here.formatted;
    }
  }

  // Only a push of the space makes its draft the project's: one that sent anything else leaves it to be refused, as a
  // draft the project never had, until the project has it.
  const recorded = draft ?? origin?.draft;
  const instructions = instructionsVersion ?? origin?.instructions;
  await writeOrigin(root, {
    format: 1,
    api: connection.api,
    space: exported.value.space,
    source,
    version: { environment: 'main', ...(branch === undefined ? {} : { branch }) },
    ...(recorded ? { draft: recorded } : {}),
    files,
    downloads: { ...(origin?.downloads ?? {}), ...uploaded },
    dependencies: !origin || parts.has('runtime') || parts.has('plugins') ? next.dependencies : origin.dependencies,
    ...(dataVersion ? { data: dataVersion } : origin?.data ? { data: origin.data } : {}),
    ...(instructions ? { instructions } : {})
  });
};

export const push = async (asked: string[], options: PushOptions): Promise<void> => {
  const project = await findProject(process.cwd());
  if (!project) {
    fail('not-a-project', 'There is no package.json here or above: run plitzi space push in the project to send.');

    return;
  }

  if (project.plitzi?.kind === 'plugin') {
    fail('not-a-project', 'This is a plugin package: plitzi plugin pack and plitzi plugin upload put it on a space.');

    return;
  }

  const { root } = project;
  const origin = await readOrigin(root);
  // Where a push writes: the draft, or the branch of it the project follows — a draft of its own.
  const branch = origin?.version.branch;
  if (origin && origin.version.environment !== 'main') {
    fail(
      'not-allowed',
      `This project follows ${versionLabel(origin.version)} of ${origin.space.name}, and a push writes the draft or a branch.\n` +
        'Follow the draft first: plitzi space pull --environment main.'
    );

    return;
  }

  const connection = await pushConnection(options, origin);
  const space = connection?.space;
  if (!connection || !space) {
    return;
  }

  const source = origin?.source ?? (project.plitzi?.kind === 'project' ? project.plitzi.source : 'local');
  let before: SpaceExport | undefined;
  if (origin) {
    const exported = await requestExport(connection, String(space.id), {
      source: 'cloud',
      version: { environment: 'main', ...(branch === undefined ? {} : { branch }) },
      name: space.name
    });
    if (!exported.ok) {
      fail(exported.code, exported.error);

      return;
    }

    before = exported.value;
  }

  const format = await projectFormatter(root);
  const found = await survey(root, { origin, source, before, spaceId: space.id, format });
  const chosen = await choose(found, asked, space.name);
  if (!chosen) {
    return;
  }

  if (chosen.length === 0) {
    console.log(`Nothing to push: the project is what ${space.name} last gave it.`);

    return;
  }

  // A branch carries the design alone: the code, the data, the plugins and the files go to the draft.
  const offBranch = branch === undefined ? [] : chosen.filter(item => item.part !== 'space');
  if (offBranch.length > 0) {
    fail(
      'not-on-a-branch',
      `This project follows ${versionLabel({ environment: 'main', branch })}, which carries the design alone — not ${offBranch.map(item => item.label).join('; ')}.\n` +
        'Push its space alone (plitzi space push space), and the rest from a project that follows the draft.'
    );

    return;
  }

  const pushedTo =
    branch === undefined
      ? `${space.name}’s draft`
      : `${versionLabel({ environment: 'main', branch })} of ${space.name}`;

  const force = options.force ?? false;
  if (options.dryRun) {
    sayDryRun(
      `plitzi space push — to ${pushedTo}`,
      [...chosen]
        .sort((a, b) => ORDER.indexOf(a.part) - ORDER.indexOf(b.part))
        .map(item => `→ ${item.label}${force ? ' (--force: over whatever the space holds now)' : ''}`)
    );
    // The functions and the runtime say their own files under it, and the version they would go against.
    for (const item of chosen) {
      if (item.part === 'functions') {
        await pushFunctionsOf(root, connection, space, { force, dryRun: true });
      } else if (item.part === 'runtime') {
        await pushRuntimeOf(root, connection, space, item.entry, { dryRun: true });
      }
    }

    return;
  }

  const parts = chosen.some(item => item.part === 'space') ? await spacePartsOf(root) : undefined;
  if (!parts && chosen.some(item => item.part === 'space')) {
    return;
  }

  const sent: Pushable[] = [];
  const settled: Pushable[] = [];
  const unchanged: string[] = [];
  let draft: string | undefined;
  let target: Target | undefined;
  // Where each file of the project is on the space's CDN — what it took from there, and what this push puts there.
  const downloads: Record<string, string> = { ...(origin?.downloads ?? {}) };
  const uploaded: Record<string, string> = {};
  let dataVersion: string | undefined;
  let instructionsVersion: string | undefined;
  const version = (await readPackageJson(root))?.version ?? '0.0.0';
  const targetOnce = async (): Promise<Target | undefined> => {
    if (!target) {
      const listed = await listCdns(connection, space);
      if (!listed.ok) {
        fail(listed.code, listed.error);

        return undefined;
      }

      target = await chooseTarget(listed.value.cdns, options, space.name);
    }

    return target;
  };
  for (const item of [...chosen].sort((a, b) => ORDER.indexOf(a.part) - ORDER.indexOf(b.part))) {
    let outcome: PushOutcome = 'failed';
    if (item.part === 'plugins') {
      const at = await targetOnce();
      if (!at) {
        return;
      }

      outcome = await pushPlugin(root, connection, space, { folders: item.folders, target: at, version });
    } else if (item.part === 'files') {
      const at = await targetOnce();
      if (!at) {
        return;
      }

      const pushed = await pushFilesOf(root, connection, space, { files: item.files, target: at });
      Object.assign(uploaded, pushed.uploaded);
      Object.assign(downloads, pushed.uploaded);
      outcome = pushed.outcome;
    } else if (item.part === 'data') {
      const pushed = await pushDataOf(root, connection, space, { base: origin?.data, force, downloads });
      dataVersion = pushed.version;
      outcome = pushed.outcome;
    } else if (item.part === 'instructions') {
      const pushed = await pushInstructionsOf(root, connection, space, { base: origin?.instructions, force });
      instructionsVersion = pushed.version;
      outcome = pushed.outcome;
    } else if (item.part === 'functions') {
      outcome = await pushFunctionsOf(root, connection, space, { force });
    } else if (item.part === 'runtime') {
      outcome = await pushRuntimeOf(root, connection, space, item.entry);
    } else if (parts) {
      const pushed = await pushSpaceOf(root, connection, space, {
        parts,
        base: origin?.draft ?? null,
        force,
        downloads,
        branch
      });
      outcome = pushed.outcome;
      draft = pushed.draft;
    }

    if (outcome === 'failed') {
      if (sent.length > 0) {
        console.log(chalk.yellow(`\nPushed before it stopped: ${sent.map(done => done.label).join('; ')}.`));
        await recordPush(root, connection, space, {
          origin,
          source,
          found,
          sent: settled,
          draft,
          uploaded,
          dataVersion,
          instructionsVersion,
          branch
        });
      }

      return;
    }

    if (outcome === 'pushed') {
      sent.push(item);
    } else {
      unchanged.push(item.label);
    }

    // The draft the server found already the project's is as good as sent; functions found as pulled are not — the
    // space's copy may have moved on since, and only a pull can say.
    if (outcome === 'pushed' || item.part === 'space') {
      settled.push(item);
    }
  }

  if (settled.length > 0) {
    await recordPush(root, connection, space, {
      origin,
      source,
      found,
      sent: settled,
      draft,
      uploaded,
      dataVersion,
      instructionsVersion,
      branch
    });
  }

  if (unchanged.length > 0) {
    console.log(chalk.dim(`Already ${space.name}’s: ${unchanged.join('; ')}.`));
  }

  // What agents are told is no part of a version: they read it from now on, and there is nothing to publish.
  if (sent.some(item => item.part !== 'instructions')) {
    console.log(
      chalk.green(`\nPushed to ${pushedTo}.`) +
        chalk.dim(
          branch === undefined
            ? ' Publish it in the builder to take it live.'
            : ' Ask for its review in the builder’s Branches panel, and merge it into the draft once approved.'
        )
    );
  }
};
