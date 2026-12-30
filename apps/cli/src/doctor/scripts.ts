import fs from 'node:fs/promises';
import path from 'node:path';

import { isRecord } from '@plitzi/sdk-shared/helpers';

import { keepFolder } from './repairs';
import { sayer } from './types';

import type { DoctorContext, Finding } from './types';

/**
 * The scripts of `package.json` a project wrote itself, against what Node needs to run it. The CLI's own name a command
 * (`plitzi-server start`) and nothing of this: what it takes is that command's to know.
 */

const say = sayer('packages');

export const stringsOf = (value: unknown): Record<string, string> =>
  isRecord(value)
    ? Object.fromEntries(
        Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === 'string')
      )
    : {};

/**
 * What replaces a script with the CLI's, whoever wrote it: `upgrade` rewrites one the CLI recorded as written, and one
 * the project changed — or an older CLI wrote, before its scripts were recorded — only when it is taken.
 */
const takeScript = (name: string): string =>
  `plitzi upgrade packages --write --take script:${name} replaces it with the CLI's (without --write it shows both first).`;

/** The scripts that start Node on a file of the project — not `start:prod`, whose file `build` writes. */
const NODE_SCRIPTS = ['start', 'start:dev', 'author'] as const;

/** The variables a script sets before its command — `NODE_ENV=production node …` — by name. */
const assignmentsOf = (command: string): Record<string, string> =>
  Object.fromEntries(
    [...(/^((?:\w+=\S*\s+)*)/.exec(command)?.[1] ?? '').matchAll(/(\w+)=(\S*)/g)].map(([, name, value]) => [
      name,
      value
    ])
  );

/** A script's words when its command runs Node — after any variable it sets first — and none when it runs anything else. */
const nodeWords = (command: string | undefined): string[] => {
  const words = (command ?? '').replace(/^(?:\w+=\S*\s+)*/, '').split(/\s+/);

  return words[0] === 'node' ? words : [];
};

/**
 * What a script of the project's own that runs Node needs on disk: the file it starts, and every folder `--watch-path`
 * names — Node stops at start when one of them is not there. The CLI's run `plitzi-server`, which looks itself.
 */
export const scriptTargetChecks = async ({ root, manifest }: DoctorContext): Promise<Finding[]> => {
  const scripts = stringsOf(manifest.scripts);
  const findings: Finding[] = [];
  for (const name of NODE_SCRIPTS) {
    const command = scripts[name];
    const words = nodeWords(command).slice(1);
    const watched = words.flatMap(word => /^--watch-path=(.+)$/.exec(word)?.[1] ?? []);
    const started = words.filter(word => !word.startsWith('-')).at(-1);
    for (const folder of watched) {
      if (
        !(await fs.stat(path.join(root, folder)).then(
          () => true,
          () => false
        ))
      ) {
        findings.push(
          say.error(
            'watch-path-missing',
            `The script ${name} watches ${folder}, which is not there: Node stops before it starts.`,
            {
              file: 'package.json',
              fix: `Create ${folder} (with a .gitkeep, so git keeps it), or take the --watch-path out.`,
              // A folder, or the file a path names: only a folder is made — a missing file is the project's to write.
              ...(path.extname(folder) === '' ? { repair: keepFolder(root, folder) } : {})
            }
          )
        );
      }
    }

    if (
      started &&
      !(await fs.stat(path.join(root, started)).then(
        stat => stat.isFile(),
        () => false
      ))
    ) {
      findings.push(
        say.error('script-target-missing', `The script ${name} runs ${started}, which is not there.`, {
          file: 'package.json',
          fix: `Point ${name} at the file that starts the project.`
        })
      );
    }
  }

  return findings;
};

/** The scripts that run a server project's code, which reads its settings from `process.env` as it loads. */
const SERVER_SCRIPTS = ['start', 'start:dev', 'start:prod', 'author'] as const;

/** What has Node read `.env` before the project's code: its own flag, or — under `--watch` — the server's preload. */
const ENV_FLAG = /^--env-file(-if-exists)?=/;
const ENV_PRELOAD = '@plitzi/sdk-server/env';

/**
 * A server project's settings are in `process.env` only when Node reads `.env` as it starts: no file of the project
 * loads it. A script running the project's code without it starts the server with none of them — a cloud one refuses
 * to, and the rest find no signing key the first time they sign. And Node's flag in a watched script hands the watcher
 * the folder `.env` is in, the project's root: with `--watch-path`, every write in the project restarts it — the
 * server's own `tmp/` at boot, forever. The CLI's scripts run `plitzi-server`, which knows all of it.
 */
export const scriptEnvChecks = ({ answers, manifest }: DoctorContext): Finding[] => {
  if (answers.mode !== 'server') {
    return [];
  }

  const scripts = stringsOf(manifest.scripts);

  return SERVER_SCRIPTS.flatMap(name => {
    const words = nodeWords(scripts[name]);
    const launched = /\bplitzi-server\s+start\b/.test(scripts[name] ?? '');
    if (words.length === 0 && !launched) {
      return [];
    }

    // What runs in production says so itself: without it the server is a development one — its dev tools, the trace of
    // every action in the answer a visitor gets — wherever it was deployed and somebody forgot the variable.
    if (
      name === 'start:prod' &&
      assignmentsOf(scripts[name]).NODE_ENV !== 'production' &&
      !(launched && scripts[name].includes('--production'))
    ) {
      return [
        say.warning(
          'start-prod-not-production',
          'The script start:prod does not run in production by itself: wherever NODE_ENV=production is not set, the server is a development one — its dev tools on, and the trace of every action in what a visitor is answered.',
          {
            file: 'package.json',
            fix: `${launched ? '--production after plitzi-server start' : 'NODE_ENV=production before node'} in start:prod — ${takeScript('start:prod')}`
          }
        )
      ];
    }

    if (launched) {
      return [];
    }

    const flagged = words.some(word => ENV_FLAG.test(word));
    const preloaded = words.some(
      (word, index) => word === `--import=${ENV_PRELOAD}` || (word === '--import' && words[index + 1] === ENV_PRELOAD)
    );
    const watched = words.some(word => word.startsWith('--watch'));
    if (flagged && watched) {
      return [
        say.warning(
          'script-env-watched',
          `The script ${name} watches with Node's --env-file: Node then restarts it on any write in the project — the server's own tmp/ at boot, over and over.`,
          {
            file: 'package.json',
            fix: `Preload it instead: node --import ${ENV_PRELOAD} in ${name}, in place of --env-file — ${takeScript(name)}`
          }
        )
      ];
    }

    return flagged || preloaded
      ? []
      : [
          say.warning(
            'script-env-unread',
            `The script ${name} runs Node without reading .env: its settings are not in process.env.`,
            {
              file: 'package.json',
              fix: `Add ${watched ? `--import ${ENV_PRELOAD}` : '--env-file-if-exists=.env'} after node in ${name} — ${takeScript(name)}`
            }
          )
        ];
  });
};
