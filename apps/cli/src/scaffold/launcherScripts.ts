import { AUTHOR_FILE, BUILD_DIR, BUILD_FILE, MAIN_FILE, SERVER_CODE_DIRS } from './paths';

/**
 * The scripts an older CLI wrote with Node's flags in them (`node --import @plitzi/sdk-server/env --watch-path=… …`),
 * as the command that knows those flags (`plitzi-server`, `apps/server/src/launch.ts`). Told by what a script says and
 * not by who wrote it: a project whose scripts were never recorded, or that added a folder of its own to watch, is
 * carrying Plitzi's flags all the same.
 */

const PRELOAD = '@plitzi/sdk-server/env';
const BUILT_MAIN = `${BUILD_DIR}/main.js`;

const plain = (file: string): string => file.replace(/^\.\//, '').replace(/\/$/, '');

/** What `node …` is told in a script: none when anything in it is not one of the flags the CLI ever wrote there. */
const nodeRun = (command: string) => {
  const words = command.trim().split(/\s+/);
  const production = words[0] === 'NODE_ENV=production';
  if (production) {
    words.shift();
  }

  if (words.shift() !== 'node') {
    return undefined;
  }

  const run = { production, env: false, preload: false, watched: [] as string[], inspect: '', file: '' };
  for (let at = 0; at < words.length; at++) {
    const word = words[at];
    const watched = /^--watch-path=(\S+)$/.exec(word)?.[1];
    if (word === '--env-file-if-exists=.env') {
      run.env = true;
    } else if (word === `--import=${PRELOAD}`) {
      run.preload = true;
    } else if (word === '--import' && words[at + 1] === PRELOAD) {
      run.preload = true;
      at++;
    } else if (watched !== undefined) {
      run.watched.push(plain(watched));
    } else if (/^--inspect(=\S+)?$/.test(word)) {
      run.inspect = word;
    } else if (at === words.length - 1 && !word.startsWith('-')) {
      run.file = plain(word);
    } else {
      return undefined;
    }
  }

  return run;
};

/**
 * The `plitzi-server` command that does what `command` does, or none when it does something else: a flag of the
 * project's own, a file of its own, `.env` left unread. A folder it watches besides Plitzi's is kept (`--watch`).
 */
export const launcherScript = (command: string): string | undefined => {
  if (command.trim() === `node ${BUILD_FILE}`) {
    return 'plitzi-server build';
  }

  const run = nodeRun(command);
  if (!run || !(run.env || run.preload)) {
    return undefined;
  }

  if (run.watched.length > 0) {
    const known: readonly string[] = [MAIN_FILE, ...SERVER_CODE_DIRS];
    const own = run.watched.filter(each => !known.includes(each));

    // Node's own env flag under its watcher restarts on every write: `doctor` says that one apart, and it is not the same.
    return run.file === MAIN_FILE && run.preload && !run.env && !run.production
      ? ['plitzi-server dev', ...(run.inspect ? [run.inspect] : []), ...own.map(each => `--watch ${each}`)].join(' ')
      : undefined;
  }

  if (run.inspect) {
    return undefined;
  }

  if (run.file === BUILT_MAIN) {
    return run.production ? 'plitzi-server start --production' : undefined;
  }

  return run.production
    ? undefined
    : { [MAIN_FILE]: 'plitzi-server start', [AUTHOR_FILE]: 'plitzi-server author' }[run.file];
};
