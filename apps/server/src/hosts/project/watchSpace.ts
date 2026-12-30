import { spawn } from 'node:child_process';
import { watch } from 'node:fs';
import path from 'node:path';

import { isRecord } from '@plitzi/sdk-shared/helpers';
import { AUTHOR_FILE, MAIN_FILE, SERVER_CODE_DIRS, SOURCE_DIR } from '@plitzi/sdk-shared/project';

import type { LiveScreen } from './liveScreen';
import type { Schema, Style } from '@plitzi/sdk-shared';
import type { ChildProcess } from 'node:child_process';

/** The two documents a page server renders a space from, as the author script hands them over. */
export type AuthoredDocuments = { schema: Schema; style: Style };

/**
 * What the author script sent: its own `{ schema, style }`, which `authorSpace` built and checked — the message is
 * looked at only for its shape, so a stray one from a script that is not the CLI's is not served.
 */
const isAuthoredDocuments = (message: unknown): message is AuthoredDocuments =>
  isRecord(message) && isRecord(message.schema) && isRecord(message.style);

/** What `start:dev` restarts the server on, as the watcher of `src/` names it: relative to that folder. */
const serverCode = [MAIN_FILE, ...SERVER_CODE_DIRS].map(each => path.relative(SOURCE_DIR, each));

/**
 * What of `src/` is the space's: everything but the server's own code (`SERVER_CODE_DIRS`, its entry point), which
 * `start:dev` restarts the server on instead; and of a plugin, only its declaration — its component is swapped in the
 * open pages by the server itself.
 */
const authored = (file: string): boolean =>
  !serverCode.some(each => file === each || file.startsWith(`${each}${path.sep}`)) &&
  (!/^plugins([\\/]|$)/.test(file) || path.basename(file) === 'declaration.ts');

/** The most of what a refusing script printed that is kept to say why: its report starts with what matters. */
const SAID_MOST = 4000;

/** The live screen's part that says how the space authors. */
export const SPACE_PART = 'space';

/** What a save made of the space, as the live screen says it: how it went, when and how many so far, then what the script said. */
export const outcomeLines = (
  state: 'authoring' | 'served' | 'refused',
  saves: number,
  at: string,
  said: string
): string[] => {
  const heading = {
    authoring: `… authoring the space (save ${String(saves)})`,
    served: `✓ ${at} · the space as last saved (save ${String(saves)})`,
    refused: `✗ ${at} · the last save was refused (save ${String(saves)}): the page shows the last space that authored`
  }[state];

  const lines = said.split(/\r?\n/).filter(line => line.trim() !== '');
  // Not problems, and long: named here, whole where they are asked for. A warning or a refusal is said whole.
  const suggested = lines.flatMap(line => /^\[suggest\] ([\w-]+)/.exec(line)?.[1] ?? []);
  const rest = lines.filter(line => !/^\[suggest(ions)?\] /.test(line));
  const names = [...new Set(suggested)].join(', ');

  return ['', heading, ...rest, ...(suggested.length > 0 ? [`  suggested: ${names} — npm run author says each`] : [])];
};

/**
 * A save to the space, while developing: re-authored by the project's `.plitzi/author.ts` in a process of its own — the
 * only way to read every file of it again, which an import never does twice — and handed over IPC (`--ipc`), so
 * `onAuthored` swaps the documents the server serves. What it refuses is printed by the script, and handed to
 * `onRefused`: the page keeps the last space that authored. Saves in quick succession author once; one during a run,
 * once more after it. In a terminal (`screen`) what each run says takes the place of what the last one did; anywhere
 * else it is printed, run after run. Answers what stops watching.
 */
export const watchSpace = (
  root: string,
  onAuthored: (documents: AuthoredDocuments) => void,
  onRefused: (why: string) => void,
  screen?: LiveScreen
): (() => void) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running: ChildProcess | undefined;
  let again = false;
  let stopped = false;
  let saves = 0;
  /** What the last run that ended said: kept in sight while the next one runs. */
  let shown = '';
  const author = (): void => {
    if (stopped) {
      return;
    }

    if (running) {
      again = true;

      return;
    }

    let documents: AuthoredDocuments | undefined;
    let said = '';
    let printed = '';
    saves += 1;
    const show = (state: 'authoring' | 'served' | 'refused'): void => {
      screen?.show(SPACE_PART, outcomeLines(state, saves, new Date().toTimeString().slice(0, 8), shown));
    };
    show('authoring');
    const child = spawn(process.execPath, [path.join(root, AUTHOR_FILE), '--ipc'], {
      cwd: root,
      stdio: ['inherit', screen ? 'pipe' : 'inherit', 'pipe', 'ipc']
    });
    running = child;
    // Printed as ever, and kept: what it refused is why the page is still the last space that authored.
    child.stdout?.on('data', (chunk: Buffer) => {
      printed += chunk.toString('utf8');
    });
    child.stderr?.on('data', (chunk: Buffer) => {
      if (screen) {
        printed += chunk.toString('utf8');
      } else {
        process.stderr.write(chunk);
      }

      said = `${said}${chunk.toString('utf8')}`.slice(0, SAID_MOST);
    });
    child.on('message', message => {
      if (isAuthoredDocuments(message)) {
        documents = message;
      }
    });
    child.on('error', error => {
      console.error(`[author] ${AUTHOR_FILE} did not run: ${error.message}`);
      onRefused(`${AUTHOR_FILE} did not run: ${error.message}`);
    });
    child.on('close', code => {
      running = undefined;
      if (stopped) {
        return;
      }

      shown = printed;
      show(code === 0 ? 'served' : 'refused');
      if (code === 0 && documents) {
        onAuthored(documents);
      } else if (code === 0) {
        console.error(
          `[author] ${AUTHOR_FILE} authored the space and handed nothing over: it is older than this server — npx plitzi upgrade files --write`
        );
      } else {
        onRefused(said.trim() || `${AUTHOR_FILE} exited with ${String(code)} and said nothing`);
      }

      if (again) {
        again = false;
        author();
      }
    });
  };

  const watcher = watch(path.join(root, SOURCE_DIR), { recursive: true }, (_event, file) => {
    if (!file || !authored(file)) {
      return;
    }

    clearTimeout(timer);
    timer = setTimeout(author, 100);
  });

  return () => {
    stopped = true;
    clearTimeout(timer);
    watcher.close();
    running?.kill();
  };
};
