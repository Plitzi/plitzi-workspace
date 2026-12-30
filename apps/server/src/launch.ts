import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

import { AUTHOR_FILE, BUILD_DIR, MAIN_FILE, SERVER_CODE_DIRS } from '@plitzi/sdk-shared/project/paths';

/**
 * `plitzi-server start`, `dev`, `build` and `author`: how a project's server is run, so a project's `package.json` names the
 * command and none of the flags Node needs for it — which change with Plitzi, and are its to know.
 *
 * What runs the project's code reads its `.env` before any module of the project is evaluated, a variable the environment already sets
 * kept: `serverOptions.ts` and the actions read it at their top level.
 */

/** What `npm run build` writes and production runs: the entry point, bundled. */
const BUILT_MAIN = `${BUILD_DIR}/${path.basename(MAIN_FILE, '.ts')}.js`;

const USAGE = `plitzi-server — a project's server, run from its root with its .env read

  start [--production]   serve the project (${MAIN_FILE}); --production serves what npm run build wrote (${BUILT_MAIN})
  dev [--inspect[=<[host:]port>]] [--watch <path>]...
                         serve it while developing, started again on a save to the server's own code;
                         --watch adds a folder or file of your own, --inspect opens Node's inspector (127.0.0.1:9229)
  build [--external <package>]...
                         bundle the server for production into ${BUILD_DIR}/; --external leaves a package of yours to
                         node_modules: one that reads files of its own by their path
  author [--json]        author the space and say what it found (${AUTHOR_FILE})

  --verbose              every line the server has to say
  -- <argument>...       the project's own arguments
`;

export type Launch =
  /** Run in this process: nothing Node has to be started with. */
  | { kind: 'run'; file: string; args: string[]; production: boolean }
  /** Node started again with what only its command line takes: its watcher, the inspector. */
  | { kind: 'watch'; nodeArgs: string[] }
  | { kind: 'build'; external: string[] }
  | { kind: 'help' }
  | { kind: 'refused'; why: string };

const refused = (why: string): Launch => ({ kind: 'refused', why });

const OPTIONS = {
  start: { production: { type: 'boolean' }, verbose: { type: 'boolean' }, help: { type: 'boolean' } },
  dev: { watch: { type: 'string', multiple: true }, verbose: { type: 'boolean' }, help: { type: 'boolean' } },
  build: { external: { type: 'string', multiple: true }, help: { type: 'boolean' } },
  author: { json: { type: 'boolean' }, help: { type: 'boolean' } }
} as const;

type Command = keyof typeof OPTIONS;

const isCommand = (name: string | undefined): name is Command => name !== undefined && Object.hasOwn(OPTIONS, name);

/** `--inspect`, or `--inspect=<[host:]port>`: a value of its own or none, which `parseArgs` has no option for. */
const INSPECT = /^--inspect(?:=\S+)?$/;

const missing = (root: string, file: string): boolean => !existsSync(path.join(root, file));

/** `flags` handed on as they were given: what the project's own process reads of them. */
const passed = (values: Readonly<Record<string, unknown>>, flags: readonly string[]): string[] =>
  flags.filter(flag => values[flag] === true).map(flag => `--${flag}`);

const planStart = (root: string, args: string[], own: string[]): Launch => {
  const { values } = parseArgs({ args, options: OPTIONS.start });
  if (values.help) {
    return { kind: 'help' };
  }

  const production = values.production === true;
  const file = production ? BUILT_MAIN : MAIN_FILE;
  if (missing(root, file)) {
    return refused(
      production ? `${file} is not there: npm run build writes it.` : `${file} is not in ${root}: run it in a project.`
    );
  }

  return { kind: 'run', file, args: [...passed(values, ['verbose']), ...own], production };
};

const planBuild = (root: string, args: string[]): Launch => {
  const { values } = parseArgs({ args, options: OPTIONS.build });
  if (values.help) {
    return { kind: 'help' };
  }

  return missing(root, MAIN_FILE)
    ? refused(`${MAIN_FILE} is not in ${root}: run it in a project.`)
    : { kind: 'build', external: values.external ?? [] };
};

const planAuthor = (root: string, args: string[], own: string[]): Launch => {
  const { values } = parseArgs({ args, options: OPTIONS.author });
  if (values.help) {
    return { kind: 'help' };
  }

  return missing(root, AUTHOR_FILE)
    ? refused(`${AUTHOR_FILE} is not in ${root}: only a project whose space is its own code authors one.`)
    : { kind: 'run', file: AUTHOR_FILE, args: [...passed(values, ['json']), ...own], production: false };
};

/**
 * Watched by path, never wholesale: the server builds the plugins into `tmp/` and imports what it built, so a bare
 * `--watch` restarts on its own output, for ever. For the same reason `.env` is preloaded in the watched process
 * (`preload`, `src/env.ts`) rather than given to Node as `--env-file`, which has it watch the project's whole root.
 */
const planDev = (root: string, args: string[], own: string[], preload: string): Launch => {
  const { values } = parseArgs({ args: args.filter(arg => !INSPECT.test(arg)), options: OPTIONS.dev });
  if (values.help) {
    return { kind: 'help' };
  }

  if (missing(root, MAIN_FILE)) {
    return refused(`${MAIN_FILE} is not in ${root}: run it in a project.`);
  }

  // Node stops before it starts on a path that is not there: a folder of Plitzi's the project has no use for is left
  // out, one the project names itself is a mistake worth saying.
  const extra = values.watch ?? [];
  const lost = extra.find(each => missing(root, each));
  if (lost !== undefined) {
    return refused(`--watch ${lost}: it is not in ${root}.`);
  }

  const watched = [MAIN_FILE, ...SERVER_CODE_DIRS.filter(each => !missing(root, each)), ...extra];

  return {
    kind: 'watch',
    nodeArgs: [
      '--import',
      preload,
      ...args.filter(arg => INSPECT.test(arg)),
      ...watched.map(each => `--watch-path=${each}`),
      MAIN_FILE,
      ...passed(values, ['verbose']),
      ...own
    ]
  };
};

/** What `argv` runs in the project at `root` — none, when it is another of the program's commands. */
export const planLaunch = (argv: readonly string[], root: string, preload: string): Launch | undefined => {
  const [command, ...rest] = argv;
  if (!isCommand(command)) {
    return undefined;
  }

  const cut = rest.indexOf('--');
  const args = cut === -1 ? rest : rest.slice(0, cut);
  const own = cut === -1 ? [] : rest.slice(cut + 1);
  const plans: Record<Command, () => Launch> = {
    start: () => planStart(root, args, own),
    dev: () => planDev(root, args, own, preload),
    build: () => planBuild(root, args),
    author: () => planAuthor(root, args, own)
  };
  try {
    return plans[command]();
  } catch (error) {
    // A flag mistyped — `--prod` — is never passed on unsaid: it would serve a development server in production.
    return refused(error instanceof Error ? error.message : String(error));
  }
};

const build = async (external: string[]): Promise<void> => {
  // Only for a build: a server that starts never loads what bundles one.
  const { bundleProject } = await import('./bundle');
  try {
    const { modules, chunks, ms } = await bundleProject({ external });
    process.stdout.write(
      `[build] ${modules} modules of the project and ${chunks} chunks of the packages they import, ${ms} ms\n`
    );
  } catch (error) {
    // What esbuild refuses it has printed already, each at its file and line.
    if (!(error instanceof Error && 'errors' in error)) {
      throw error;
    }

    process.exitCode = 1;
  }
};

/**
 * Runs what `argv` asks for in the working directory, or answers false when it is none of these commands. `preload` is
 * the URL of the module that reads `.env` (`src/env.ts`).
 */
export const launch = async (argv: readonly string[], preload: string): Promise<boolean> => {
  const plan = planLaunch(argv, process.cwd(), preload);
  if (plan === undefined) {
    return false;
  }

  if (plan.kind === 'help') {
    process.stdout.write(USAGE);

    return true;
  }

  if (plan.kind === 'refused') {
    process.stderr.write(`plitzi-server: ${plan.why}\n\n${USAGE}`);
    process.exitCode = 2;

    return true;
  }

  if (plan.kind === 'watch') {
    // In this process's place: one fewer kept in memory, and a signal reaches Node as it would from its own command.
    if (process.platform !== 'win32' && process.execve) {
      process.execve(process.execPath, [process.execPath, ...plan.nodeArgs], process.env);
    }

    // Windows has no such call. Ctrl-C reaches every process of the console: this one waits for the server's own end.
    process.on('SIGINT', () => undefined);
    process.exitCode = spawnSync(process.execPath, plan.nodeArgs, { stdio: 'inherit' }).status ?? 1;

    return true;
  }

  if (plan.kind === 'build') {
    await build(plan.external);

    return true;
  }

  if (plan.production) {
    // Said here and not left to the deployment: without it the server is a development one — its dev tools, the trace
    // of every action in what a visitor is answered.
    process.env.NODE_ENV = 'production';
  }

  const file = path.resolve(plan.file);
  // As `node <file>` has it: whether the project runs built or from its source is told by the script's own path
  // (`projectModule`), and its flags are read from there on.
  process.argv.splice(1, process.argv.length - 1, file, ...plan.args);
  await import(preload);
  await import(pathToFileURL(file).href);

  return true;
};
