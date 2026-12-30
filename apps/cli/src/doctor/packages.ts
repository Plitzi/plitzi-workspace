import fs from 'node:fs/promises';
import path from 'node:path';

import { CLIENT_UPGRADE } from '@plitzi/sdk-shared/clients';
import { isRecord } from '@plitzi/sdk-shared/helpers';

import { editManifest } from './repairs';
import { scriptEnvChecks, scriptTargetChecks, stringsOf } from './scripts';
import { sayer } from './types';
import { compareVersions, floorOf, floorOnLine, satisfies, versionOf, versionText } from './versions';
import { readBehind } from '../account/behind';
import { installedOf, readManifest } from '../commands/project/installed';
import { localPackages } from '../commands/project/localPackages';
import { planPackages } from '../commands/project/upgrade';
import { ownRetired } from '../commands/project/upgradeFiles';
import { installCommand, LOCKFILES } from '../scaffold';
import { launcherScript } from '../scaffold/launcherScripts';
import { projectDlx } from '../scaffold/packageManager';
import { CLI_VERSION, NODE_ENGINES, SDK_VERSION, packageJson } from '../scaffold/project';

import type { Check, DoctorContext, Finding } from './types';
import type { InstalledPackage } from '../commands/project/installed';

/**
 * `package.json` and what it installed: the packages the project's own code and the CLI's need, declared and installed
 * at versions that agree — one copy of the SDK and of React, never two — the scripts, and the Node that runs them.
 */

const say = sayer('packages');

const UPGRADE_PACKAGES = 'plitzi upgrade packages --write';

/** Without these the project does not start, author or build: missing, they are errors, any other a warning. */
const ESSENTIAL_SCRIPTS: ReadonlySet<string> = new Set(['start', 'start:dev', 'build', 'start:prod', 'author']);

/** Whether anything is installed for the project at all: a `node_modules` here or in a workspace above. */
const hasNodeModules = async (root: string): Promise<boolean> => {
  for (let dir = root; ; dir = path.dirname(dir)) {
    if (
      await fs.stat(path.join(dir, 'node_modules')).then(
        stat => stat.isDirectory(),
        () => false
      )
    ) {
      return true;
    }

    if (path.dirname(dir) === dir) {
      return false;
    }
  }
};

/**
 * What the Node that runs the project lacks: its line — a major before the range's lowest is one the project does not
 * run on — or the security fixes its line's release has, a patch on its own line, never a new major.
 */
export const nodeFindings = (version: string): Finding[] => {
  const running = versionOf(version);
  const floor = floorOf(NODE_ENGINES.node);
  if (running && floor && running[0] < floor[0]) {
    return [
      say.error(
        'node-too-old',
        `Node ${version} runs this, and the project needs Node ${String(floor[0])} or newer (${NODE_ENGINES.node}).`,
        { fix: `Install Node ${versionText(floor)} or newer (nvm install ${versionText(floor)}).` }
      )
    ];
  }

  if (!running || satisfies(version, NODE_ENGINES.node) !== false) {
    return [];
  }

  const patched = floorOnLine(NODE_ENGINES.node, running[0]);

  return [
    say.warning(
      'node-unpatched',
      `Node ${version} runs this without the security fixes the project asks for (${NODE_ENGINES.node}).`,
      {
        fix: patched
          ? `Install Node ${versionText(patched)} or newer on its line (nvm install ${versionText(patched)}).`
          : `Install a Node the range allows: ${NODE_ENGINES.node}.`
      }
    )
  ];
};

/**
 * A second copy of a package a page must hold once, installed inside another: a second React breaks every hook, and a
 * second SDK a second runtime that the first never sees.
 */
const nestedCopies = async (installed: InstalledPackage, singletons: readonly string[]): Promise<string[]> =>
  (
    await Promise.all(
      singletons.map(async name => ((await readManifest(path.join(installed.dir, 'node_modules', name))) ? [name] : []))
    )
  ).flat();

const declaredRanges = (context: DoctorContext): Record<string, string> => ({
  ...stringsOf(context.manifest.devDependencies),
  ...stringsOf(context.manifest.dependencies)
});

const manifestChecks = (context: DoctorContext): Finding[] => {
  const findings: Finding[] = [];
  if (context.manifest.type !== 'module') {
    findings.push(
      say.error(
        'not-esm',
        'package.json does not say "type": "module": Node reads every file of the project as CommonJS.',
        {
          file: 'package.json',
          fix: 'Add "type": "module" to package.json.',
          repair: editManifest(context.root, 'sets "type": "module" in package.json', manifest => {
            manifest.type = 'module';
          })
        }
      )
    );
  }

  const engines = isRecord(context.manifest.engines) ? context.manifest.engines.node : undefined;
  if (typeof engines !== 'string') {
    findings.push(
      say.warning(
        'engines-missing',
        `package.json names no Node version: the project needs Node ${NODE_ENGINES.node}.`,
        {
          file: 'package.json',
          fix: `Add "engines": { "node": "${NODE_ENGINES.node}" } to package.json.`,
          repair: editManifest(
            context.root,
            `sets "engines": { "node": "${NODE_ENGINES.node}" } in package.json`,
            manifest => {
              manifest.engines = { ...(isRecord(manifest.engines) ? manifest.engines : {}), ...NODE_ENGINES };
            }
          )
        }
      )
    );
  }

  // One an older CLI wrote — `>=22.18` — lets a Node the project no longer runs on install it: raised to the range.
  if (typeof engines === 'string' && engines !== NODE_ENGINES.node) {
    findings.push(
      say.warning(
        'engines-behind',
        `package.json says Node ${engines}: the project runs on ${NODE_ENGINES.node} — Node 24 at least, with its security fixes.`,
        {
          file: 'package.json',
          fix: `Set "engines": { "node": "${NODE_ENGINES.node}" } in package.json.`,
          repair: editManifest(
            context.root,
            `sets "engines": { "node": "${NODE_ENGINES.node}" } in package.json`,
            manifest => {
              manifest.engines = { ...(isRecord(manifest.engines) ? manifest.engines : {}), ...NODE_ENGINES };
            }
          )
        }
      )
    );
  }

  findings.push(...nodeFindings(process.versions.node));

  return findings;
};

/** What the CLI writes into `package.json` that the project lacks or holds older, and the scripts it changed. */
const scaffoldChecks = async (context: DoctorContext): Promise<Finding[]> => {
  const text = await fs.readFile(path.join(context.root, 'package.json'), 'utf-8');
  const plan = planPackages(text, context.answers, {
    wrote: context.record?.scripts,
    ownFiles: await ownRetired(context.root, context.record?.files ?? {})
  });
  const findings: Finding[] = [];
  for (const { section, name, range } of plan.added) {
    findings.push(
      (section === 'dependencies' ? say.error : say.warning)(
        'dependency-missing',
        `${name} is not in package.json: ${section === 'dependencies' ? 'the project imports it' : 'a script of the project runs it'} (${range}).`,
        { file: 'package.json', fix: UPGRADE_PACKAGES }
      )
    );
  }

  // One line for every package behind the same version: one fact, and one command that settles all of them.
  const behind = new Map<string, string[]>();
  for (const { name, from, to } of plan.raised) {
    behind.set(to, [...(behind.get(to) ?? []), `${name} ${from}`]);
  }

  for (const [to, packages] of behind) {
    findings.push(
      say.warning(
        'sdk-behind',
        packages.length === 1
          ? `${packages[0]} is behind this CLI (${to}): what it writes is for ${to}.`
          : `${String(packages.length)} packages are behind this CLI (${to}) — ${packages.join(', ')}: what it writes is for ${to}.`,
        { file: 'package.json', fix: UPGRADE_PACKAGES }
      )
    );
  }

  for (const { name, command } of plan.scripts) {
    findings.push(
      (ESSENTIAL_SCRIPTS.has(name) ? say.error : say.warning)(
        'script-missing',
        `The script ${name} is gone: the CLI's is "${command}".`,
        { file: 'package.json', fix: UPGRADE_PACKAGES }
      )
    );
  }

  for (const { name, from, to } of plan.updatedScripts) {
    findings.push(
      say.warning(
        'script-outdated',
        launcherScript(from) === to
          ? `The script ${name} spells out what Plitzi does by itself now: "${to}" does the same.`
          : `The script ${name} is as an older CLI wrote it: this one writes "${to}".`,
        { file: 'package.json', fix: UPGRADE_PACKAGES }
      )
    );
  }

  for (const { name, yours } of plan.ownScripts) {
    findings.push(
      say.info('script-yours', `The script ${name} is the project's own: "${yours}".`, { file: 'package.json' })
    );
  }

  return findings;
};

/** The SDK's packages are released together: one version for all of them, and the CLI's or newer. */
const sdkVersionChecks = (context: DoctorContext, sdk: readonly string[]): Finding[] => {
  const declared = declaredRanges(context);
  const floors = sdk.flatMap(name => {
    const floor = name in declared ? floorOf(declared[name]) : undefined;

    return floor ? [{ name, floor }] : [];
  });
  const distinct = [...new Set(floors.map(({ floor }) => versionText(floor)))];
  const findings: Finding[] = [];
  if (distinct.length > 1) {
    findings.push(
      say.error(
        'sdk-versions-mixed',
        `The SDK's packages are released together, and package.json names ${distinct.length} versions of them: ${floors.map(({ name, floor }) => `${name} ${versionText(floor)}`).join(', ')}.`,
        { file: 'package.json', fix: UPGRADE_PACKAGES }
      )
    );
  }

  const cli = versionOf(CLI_VERSION);
  const newest = floors
    .map(({ floor }) => floor)
    .sort(compareVersions)
    .at(-1);
  if (cli && newest && compareVersions(newest, cli) > 0) {
    findings.push(
      say.warning(
        'cli-behind',
        `The project is on the SDK ${versionText(newest)}, and this CLI is ${CLI_VERSION}: what it checks and writes is older than the project.`,
        { fix: projectDlx('@plitzi/cli@latest doctor') }
      )
    );
  }

  return findings;
};

/** What is installed: every package declared, at a version its range allows — and one copy of each that must be one. */
const installChecks = async (context: DoctorContext, sdk: readonly string[]): Promise<Finding[]> => {
  const install = installCommand(context.manager);
  if (!(await hasNodeModules(context.root))) {
    return [say.error('not-installed', 'Nothing is installed: there is no node_modules.', { fix: install })];
  }

  const findings: Finding[] = [];
  const declared = declaredRanges(context);
  const singletons = [...sdk, 'react', 'react-dom'];
  const installed = new Map<string, InstalledPackage>();
  // Installed by hand, linked or overridden: the project's choice, which an install would undo — said, never refused.
  // Packages that came the same way are one line — eighteen tarballs of one folder are one fact, not eighteen.
  const local = new Map((await localPackages(context.root)).map(entry => [entry.name, entry.from]));
  const byOrigin = new Map<string, string[]>();
  for (const [name, from] of local) {
    const origin = from.replace(/[^/\s,]+\.tgz/g, '<package>.tgz');
    byOrigin.set(origin, [...(byOrigin.get(origin) ?? []), name]);
  }

  for (const [origin, names] of byOrigin) {
    const [only] = names;
    findings.push(
      say.info(
        'installed-local',
        names.length === 1
          ? `${only} is installed locally — ${local.get(only) ?? origin}: an install puts the registry's in its place.`
          : `${String(names.length)} packages are installed locally — ${origin}: ${names.join(', ')}. An install puts the registry's in their place.`,
        { file: 'package.json' }
      )
    );
  }

  for (const [name, range] of Object.entries(declared)) {
    const found = await installedOf(context.root, name);
    if (!found) {
      findings.push(
        say.error('not-installed', `${name} is in package.json and not installed.`, {
          file: 'package.json',
          fix: install
        })
      );
      continue;
    }

    installed.set(name, found);
    if (!local.has(name) && satisfies(found.version, range) === false) {
      findings.push(
        say.error('installed-mismatch', `${name} ${found.version} is installed, and package.json asks for ${range}.`, {
          file: 'package.json',
          fix: install
        })
      );
    }
  }

  const sdkVersions = [...new Set(sdk.flatMap(name => installed.get(name)?.version ?? []))];
  if (sdkVersions.length > 1) {
    findings.push(
      say.error(
        'installed-mixed',
        `The SDK's packages are installed at ${sdkVersions.length} versions (${sdk.flatMap(name => (installed.has(name) ? [`${name} ${installed.get(name)?.version ?? ''}`] : [])).join(', ')}): they only work together at one.`,
        { fix: `${UPGRADE_PACKAGES}, then ${install}` }
      )
    );
  }

  const react = installed.get('react')?.version;
  const reactDom = installed.get('react-dom')?.version;
  if (react && reactDom && react !== reactDom) {
    findings.push(
      say.error('react-mismatch', `react ${react} and react-dom ${reactDom} are installed: they are one release.`, {
        fix: install
      })
    );
  }

  for (const name of singletons) {
    const found = installed.get(name);
    for (const copy of found ? await nestedCopies(found, singletons) : []) {
      findings.push(
        say.error(
          'duplicate-copy',
          `${name} installed a copy of ${copy} of its own (${path.relative(context.root, path.join(found?.dir ?? '', 'node_modules', copy))}): a page would run two of it.`,
          { fix: `Align the versions in package.json, then reinstall (${install}).` }
        )
      );
    }
  }

  return findings;
};

/** One lockfile, the one of the manager the project says it uses. */
const lockfileChecks = async (context: DoctorContext): Promise<Finding[]> => {
  const present = (
    await Promise.all(
      LOCKFILES.map(async ([file, manager]) =>
        (await fs.access(path.join(context.root, file)).then(
          () => true,
          () => false
        ))
          ? [{ file, manager }]
          : []
      )
    )
  ).flat();
  const findings: Finding[] = [];
  if (present.length > 1) {
    findings.push(
      say.warning(
        'lockfiles-mixed',
        `The project has ${present.length} lockfiles (${present.map(({ file }) => file).join(', ')}): each manager installs its own versions.`,
        { fix: `Keep the one of ${context.manager}, and delete the rest.` }
      )
    );
  }

  const declared = typeof context.manifest.packageManager === 'string' ? context.manifest.packageManager : undefined;
  const named = declared?.split('@')[0];
  if (named && present.length === 1 && present[0].manager !== named) {
    findings.push(
      say.warning(
        'manager-mismatch',
        `package.json says it installs with ${named}, and its lockfile is ${present[0].file}.`,
        { file: 'package.json', fix: `Install with ${named}, or change "packageManager".` }
      )
    );
  }

  return findings;
};

/** The platform this CLI last spoke to said it is behind: said again here while it holds (`account/behind.ts`). */
const platformChecks = async (): Promise<Finding[]> => {
  const behind = await readBehind();

  return behind
    ? [
        say.warning(
          'cli-behind-platform',
          `${behind.api} is on Plitzi ${behind.current}, and this CLI is ${CLI_VERSION}: what it sends is older than what the platform writes.`,
          { fix: CLIENT_UPGRADE.cli }
        )
      ]
    : [];
};

export const checkPackages: Check = async context => {
  const scaffold: unknown = JSON.parse(packageJson(context.answers));
  const ours = isRecord(scaffold)
    ? { ...stringsOf(scaffold.dependencies), ...stringsOf(scaffold.devDependencies) }
    : {};
  // The SDK's packages are those the CLI writes at its own version: the ones released together.
  const sdk = Object.keys(ours).filter(name => ours[name] === SDK_VERSION);

  return [
    ...manifestChecks(context),
    ...(await scaffoldChecks(context)),
    ...(await scriptTargetChecks(context)),
    ...scriptEnvChecks(context),
    ...sdkVersionChecks(context, sdk),
    ...(await installChecks(context, sdk)),
    ...(await lockfileChecks(context)),
    ...(await platformChecks())
  ];
};
