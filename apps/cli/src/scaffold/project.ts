import { createRequire } from 'node:module';
import path from 'node:path';

import { formattedJson } from './formattedJson';
import { installCommand, managerFiles, managerPackageFields, runCommand } from './packageManager';
import {
  ACTIONS_DIR,
  ADAPTERS_DIR,
  AUTHOR_FILE,
  BUILD_DIR,
  BUILD_FILE,
  CHECKS_CACHE,
  CLI_DIR,
  CLI_DIR_INCLUDE,
  DATA_ALIAS,
  DATA_DIR,
  DEV_SCRIPT,
  DEV_SERVER_FILE,
  FUNCTIONS_DIR,
  JOBS_FILE,
  KV_FILE,
  LINT_CACHE_FILE,
  MAIN_FILE,
  PROJECT_NOTES,
  PROJECT_STATE,
  PROJECT_TMP,
  REPORTS_DIR,
  RUNTIME_DIR,
  SKILLS_DIR,
  SPACE_NOTES,
  START_SCRIPT,
  TEST_OUTPUTS,
  TLS_CERT_FILE,
  TLS_KEY_FILE,
  TSCONFIG_BASE
} from './paths';
import { STARTER_TEAM, TEAM_FILE } from '../core/team';

import type { CreateAnswers, ProjectFiles } from './types';

/**
 * The version range a generated project installs, taken from the SDK this CLI was published alongside.
 *
 * Read rather than written down: the packages are versioned in lockstep, so the one resolvable from here is the
 * one whose API the generated files were written against. A hard-coded range is a range somebody has to remember
 * to bump, and the failure when they forget is a project that installs a version missing what its own code calls.
 */
const require = createRequire(import.meta.url);

export const SDK_VERSION = `^${(require('@plitzi/sdk-authoring/package.json') as { version: string }).version}`;

/** The same version, bare: this CLI's own — what `--version` prints and what wrote a project's machinery. */
export const CLI_VERSION = SDK_VERSION.slice(1);

/** The React and the Vite every generated package is written against, project or plugin. */
export const REACT_VERSION = '^19.2.8';
export const VITE_VERSION = '^8.2.1';

/**
 * What every generated project builds and checks itself with.
 *
 * React's types are here rather than in the browser half because both modes carry a plugin now, and a plugin is a
 * `.tsx` file wherever it renders. The lint stack is the same one Plitzi's own packages use — type-checked rules,
 * with Prettier owning layout and `eslint-config-prettier` keeping ESLint out of that argument.
 */
export const SHARED_DEV_DEPENDENCIES = {
  '@eslint/js': '^10.0.1',
  '@playwright/test': '^1.56.1',
  '@types/node': '^26.2.0',
  '@types/react': '^19.2.18',
  '@types/react-dom': '^19.2.4',
  // The major `@eslint/js` declares as its peer: one apart and npm refuses to install the project at all.
  eslint: '^10.10.0',
  'eslint-config-prettier': '^10.1.8',
  'eslint-plugin-react-hooks': '^7.1.1',
  globals: '^17.11.0',
  prettier: '^3.9.6',
  typescript: '^6.0.3',
  'typescript-eslint': '^8.67.0'
};

const dependencies = ({ mode, source }: CreateAnswers): Record<string, string> => ({
  /**
   * The SDK is a direct dependency in BOTH modes, and in server mode that is not redundant.
   *
   * A plugin is a browser component: it imports `RootElement` so the element's id, classes and authored CSS land
   * on what it renders. A server-mode project therefore imports the SDK from `src/plugins`, even though what it
   * runs is the page server — and importing a package you have not declared is a package that disappears the
   * first time the one that pulled it in stops depending on it.
   */
  '@plitzi/plitzi-sdk': SDK_VERSION,
  // The page server, the actions engine it is composed with (`@plitzi/sdk-actions`), and the contract its own functions
  // and runtime are written against (`@plitzi/sdk-runtime`).
  ...(mode === 'server'
    ? { '@plitzi/sdk-actions': SDK_VERSION, '@plitzi/sdk-runtime': SDK_VERSION, '@plitzi/sdk-server': SDK_VERSION }
    : {}),
  // Authoring is what turns `src/space/` into documents, so a local project always needs it. A cloud one never
  // does: its space is a document Plitzi holds, and nothing here builds one.
  ...(source === 'local' ? { '@plitzi/sdk-authoring': SDK_VERSION } : {}),
  react: REACT_VERSION,
  'react-dom': REACT_VERSION
});

/** A server-mode project runs no bundler of its own: the page server builds the plugins, and Node runs the rest. */
const devDependencies = ({ mode }: CreateAnswers): Record<string, string> => ({
  ...SHARED_DEV_DEPENDENCIES,
  // `page shot`, `page check`, `explain`, `data describe` and `upgrade` run from the project, at the version of the SDK.
  '@plitzi/cli': SDK_VERSION,
  ...(mode === 'server' ? {} : { vite: VITE_VERSION })
});

/**
 * The Node releases a project runs on: Node 24 at least — the LTS the platform runs — each line from its last security
 * release (December 2026: 24.24.0, 26.15.0). Node's security fixes are patches, and a range from 22.18 let a release
 * with known CVEs run a server. Raised with each security release; every package of the workspace says the same
 * (`engines.test.ts`).
 */
export const NODE_RANGE = '^24.24.0 || >=26.15.0';

/**
 * Node runs this project's TypeScript itself — the server, `author`, `shot` — by stripping the types, which it does
 * without a flag from 22.18. Nothing transpiles beside the server: `tsx` did, and its loader thread cost a server
 * more memory than the server itself (~270 MB to start where the same server starts in ~90), which is the difference
 * between a small host and one that is killed on boot. The price is the one `tsconfig` enforces: relative imports
 * name their `.ts` file, and only syntax that erases (no `enum`, no parameter properties).
 */
export const NODE_ENGINES = { node: NODE_RANGE };

/**
 * Node, with the project's `.env` in `process.env` before any module of it is evaluated — what `serverOptions.ts` and
 * the actions read at their top level. Read by Node itself, so no file of the project has to load first; and only if
 * there is one, so a deployment that sets its environment needs none.
 */
const nodeWithEnv = (args: string): string => `node --env-file-if-exists=.env ${args}`;

/**
 * The same, for a process Node watches: `.env` preloaded by `@plitzi/sdk-server/env`. Node's own flag would hand the
 * watcher the folder `.env` is in — the project's root — and with `--watch-path` it restarts on any change under it:
 * the server's own `tmp/dev-server.json`, written at boot, restarted it forever. A change to `.env` is a restart by hand.
 */
const watchedNodeWithEnv = (args: string): string => `node --import @plitzi/sdk-server/env ${args}`;

/** What `start:dev` restarts on: the server's own code — and, in a project made from a space, its actions' folders. */
const watchPaths = ({ source, fromSpace, runtime }: CreateAnswers): string =>
  [
    `./${MAIN_FILE}`,
    './src/config',
    ...(source === 'local' || fromSpace ? [`./${ACTIONS_DIR}`] : []),
    ...(fromSpace ? ['./src/connectors'] : []),
    ...(runtime ? [`./${RUNTIME_DIR}`] : []),
    `./${FUNCTIONS_DIR}`,
    // What serverOptions imports from there is the server's own code: a change to an adapter restarts it.
    `./${ADAPTERS_DIR}`
  ]
    .map(watched => `--watch-path=${watched}`)
    .join(' ');

/**
 * What `start` means, which is the whole difference between the two modes.
 *
 * `client` runs Vite, so a save is a hot module replacement — the page updates without reloading, and editing the
 * space is a live loop. `server` runs the page server under Node's `--watch`: there is no client bundle of this
 * project's own to hot-replace (the SDK is served by the server from its own copy), so a save to the server's code
 * restarts the process — and a save to a local space is re-authored in place and the open page reloads. Both are one command; only one of them is HMR, and calling
 * the other one HMR would be a promise the loop does not keep.
 */
export const projectScripts = (answers: CreateAnswers): Record<string, string> => {
  const { mode, source } = answers;

  return {
    ...(mode === 'server'
      ? {
          [START_SCRIPT]: nodeWithEnv(MAIN_FILE),
          /**
           * Watched by PATH, not wholesale.
           *
           * The server compiles the project's plugins into `tmp/.sdk-plugins/` and then IMPORTS what it built, so a
           * bare `--watch` sees its own output land, restarts, compiles again, and never stops. Neither the space nor
           * the plugins are among them: the server re-authors a local space on save and the open pages swap it in place
           * (`updatePages`), and the server builds a plugin again on save and the open pages swap it where it is drawn
           * — so only the server's own code restarts it: its entry, options and actions, and `src/functions/`.
           */
          [DEV_SCRIPT]: watchedNodeWithEnv(`${watchPaths(answers)} ${MAIN_FILE}`),
          /**
           * `start:dev` with Node's inspector on 127.0.0.1:9229 — a debugger (VS Code, chrome://inspect) attaches to the
           * server, and attaches again after each restart. Only the server: the author script a save runs is a process
           * of its own, started without it.
           */
          'start:dev-inspect': watchedNodeWithEnv(`--inspect ${watchPaths(answers)} ${MAIN_FILE}`),
          /**
           * What production runs: the server bundled (`${BUILD_FILE}`) — its entry and the modules it imports by their
           * path, as JavaScript, with what they share in chunks. Node strips types by loading a TypeScript transformer
           * into the process, ~10 MB a server keeps for its whole life, and resolves and links every module it imports:
           * a deployment runs what `build` wrote, a few files and no TypeScript at all.
           */
          build: `node ${BUILD_FILE}`,
          // Production by itself: without the variable the server is a development one — dev tools, every action's
          // trace in the answer — wherever somebody deployed it and forgot to set it.
          'start:prod': `NODE_ENV=production ${nodeWithEnv(`${BUILD_DIR}/main.js`)}`
        }
      : {
          start: 'vite',
          build: 'vite build',
          preview: 'vite preview'
        }),
    /**
     * The open run's approved work, served as the project is by its own dev server, on 8300: what the agents' approved
     * tasks make, in a browser, while they work — the project itself (`start:dev`) is untouched until the run's finish.
     */
    'start:preview': 'plitzi run preview',
    // A server project's with `.env` read, as its server has it when it authors the same space on a save.
    ...(source === 'local' ? { author: mode === 'server' ? nodeWithEnv(AUTHOR_FILE) : `node ${AUTHOR_FILE}` } : {}),
    // How the space's source is written — its files, data, tokens, repeats — eslint's way; `lint` is the code's.
    ...(source === 'local' ? { 'lint:space': 'plitzi space lint' } : {}),
    // One line per error — file(line,col) and the message — rather than a framed excerpt of each. Each of the three
    // keeps what it read in tmp/ and reads again only what changed: a run's lint, run twice, 3.7 s then 0.5 s —
    // and a run's task checks its copy again and again.
    typecheck: `tsc -p tsconfig.json --noEmit --pretty false --incremental --tsBuildInfoFile ${CHECKS_CACHE}/tsc.tsbuildinfo`,
    lint: `eslint . --cache --cache-location ${LINT_CACHE_FILE}`,
    format: `prettier --write . --cache --cache-location ${CHECKS_CACHE}/prettier.json`,
    // A module's own tests, beside it (`node --test`, Node stripping their types): run by `verify` and by every run's
    // checks. Without it a project's tests ran nowhere — a run's state test was red for two runs and nothing said it.
    test: "node --test 'src/**/*.test.ts'",
    visual: 'playwright test',
    // The CLI's, on the project's own Playwright: a picture of a page, and whether a page is whole — in text.
    shot: 'plitzi page shot',
    check: 'plitzi page check',
    // Every one of the above that says whether the project is left passing, in one run: only what fails is printed.
    verify: 'plitzi verify'
  };
};

/**
 * `extra` is what a project made from a space needs besides (`plitzi create --from`): the packages its plugins and
 * runtime import. The scaffold's own win where both name one — the SDK and React are this CLI's versions, which the
 * project's plugins are rebuilt against.
 */
export const packageJson = (answers: CreateAnswers, extra: Record<string, string> = {}): string =>
  `${JSON.stringify(
    {
      name: answers.name,
      version: '0.0.0',
      private: true,
      type: 'module',
      scripts: projectScripts(answers),
      dependencies: Object.fromEntries(
        Object.entries({ ...extra, ...dependencies(answers) }).sort(([a], [b]) => a.localeCompare(b))
      ),
      devDependencies: devDependencies(answers),
      engines: NODE_ENGINES,
      ...managerPackageFields(answers.packageManager)
    },
    null,
    2
  )}\n`;

/**
 * What `build` compiles: the server's own code, to `dist/`, with each relative `.ts` import rewritten to the `.js` it
 * becomes. The plugins are left out — the page server builds those itself, from their source.
 */
/** `.plitzi/build.ts`: the server bundled for production, by the package that serves it — the rules are the server's. */
export const buildScript = (): string => `/**
 * \`npm run build\`: the server as production runs it (\`start:prod\`), bundled into ${BUILD_DIR}/ — its entry, the modules it
 * imports by their path (the space, the runtime) and what they share. The plugins and functions are built from their
 * source when the server starts, as always. This file is the CLI's: \`plitzi upgrade\` keeps it current.
 */
import { bundleProject } from '@plitzi/sdk-server/bundle';

const { modules, chunks, ms } = await bundleProject();
console.log(\`[build] \${modules} modules of the project and \${chunks} chunks of the packages they import, \${ms} ms\`);
`;

/**
 * The compiler options the CLI keeps up, in its own folder: the project's `tsconfig.json` extends them and says what
 * is read — so a folder of the project's own (`scripts/`, `tools/`) is added there without touching a file of the CLI's.
 */
export const tsconfigBase = ({ mode }: CreateAnswers): string =>
  `${JSON.stringify(
    {
      compilerOptions: {
        target: 'ES2023',
        module: 'esnext',
        moduleResolution: 'bundler',
        strict: true,
        noEmit: true,
        esModuleInterop: true,
        skipLibCheck: true,
        resolveJsonModule: true,
        // What Node's own TypeScript support needs, checked here rather than found at `npm start`: a relative import
        // names its file, a type-only import says so, and nothing is written that stripping types would leave broken.
        allowImportingTsExtensions: true,
        verbatimModuleSyntax: true,
        erasableSyntaxOnly: true,
        /**
         * `vite/client` in the browser build, and it is not optional there: it is what declares a side-effect CSS
         * import and `import.meta.env`, both of which the entry point uses.
         */
        types: mode === 'client' ? ['node', 'vite/client'] : ['node'],
        // `@data/posts.json` is `src/data/posts.json` from any folder — what a type of the space's data is written with
        // (`typeof import('@data/posts.json')`). Relative to this file, which sits in the CLI's folder.
        paths: { [`${DATA_ALIAS}*`]: [`${path.posix.relative(CLI_DIR, DATA_DIR)}/*`] },
        lib: ['ES2023', 'DOM', 'DOM.Iterable'],
        jsx: 'react-jsx'
      },
      // Of the CLI's folder the typecheck reads, never what runs left: the agents' scripts kept with a run's reports are
      // none of the project's program. Relative to this file; a project's tsconfig that says its own `exclude` names it too.
      exclude: [REPORTS_DIR.slice(`${CLI_DIR}/`.length)]
    },
    null,
    2
  )}\n`;

/**
 * The project's own: the CLI's options, and what the typecheck and the lint read — add a folder of yours here. Written
 * as the project's formatter writes it, since it is the project's to format.
 */
export const tsconfig = ({ mode }: CreateAnswers): string => {
  const include = [
    CLI_DIR_INCLUDE,
    'src',
    'visual',
    'playwright.config.ts',
    ...(mode === 'client' ? ['vite.config.ts'] : [])
  ];

  return `{\n  "extends": "./${TSCONFIG_BASE}",\n  "include": [${include.map(entry => JSON.stringify(entry)).join(', ')}]\n}\n`;
};

/**
 * Yarn's four lines are Yarn's own recommendation, and they are not decoration: with the `node-modules` linker it
 * writes `.yarn/install-state.gz` into the project, which is a cache and belongs in no repository.
 */
const YARN_IGNORES = '\n.yarn/*\n!.yarn/patches\n!.yarn/plugins\n!.yarn/releases\n!.yarn/versions\n';

/**
 * `tmp/` is everything the project writes for itself and `state/` what its server keeps (`./paths`); `.plitzi/` is what
 * the CLI records about it, and is committed — a clone without it could not pull, push or upgrade.
 */
export const gitignore = ({ mode, packageManager }: CreateAnswers): string =>
  `node_modules\n${BUILD_DIR}\n.env\n${PROJECT_TMP}\n${TEST_OUTPUTS.join('\n')}\n${mode === 'server' ? `${PROJECT_STATE}\n` : ''}${packageManager === 'yarn' ? YARN_IGNORES : ''}`;

const startLine = ({ mode, packageManager, source }: CreateAnswers): string =>
  mode === 'server'
    ? `\`${runCommand(packageManager, 'start')}\` serves pages on http://127.0.0.1:8080 — or, when something else holds 8080, the next free port, which it prints and writes to \`${DEV_SERVER_FILE}\` (set \`PORT\` to choose one; \`HOST=0.0.0.0\` opens it to your network — a tablet on the same Wi-Fi — and prints the address to open there; \`plitzi cert\` serves it over HTTPS, which that tablet's browser asks of a page before it gives it the microphone, the camera or the clipboard). \`${runCommand(packageManager, 'start:dev')}\` restarts on a save to the server's code; a save to a plugin swaps it in the open page${source === 'local' ? ', and a save to the space swaps it in the open page, what you were doing there kept' : ''}; \`${runCommand(packageManager, 'start:dev-inspect')}\` is the same with Node's inspector open on 127.0.0.1:9229, for a debugger to attach to the server. In production, \`${runCommand(packageManager, 'build')}\` once and run \`${runCommand(packageManager, 'start:prod')}\`, which sets \`NODE_ENV=production\` itself: the compiled server, with no TypeScript in the process${source === 'local' ? ', and the space served as a release — `production`: its pages kept, its kv, jobs and tenants apart from what developing keeps' : ''}.`
    : `\`${runCommand(packageManager, 'start')}\` runs Vite on http://127.0.0.1:5173, with hot module replacement. \`HOST=0.0.0.0\` in \`.env\` opens it to your network — a tablet on the same Wi-Fi — and \`plitzi cert\` serves it over HTTPS, which that tablet's browser asks of a page before it gives it the microphone, the camera or the clipboard.`;

const spaceSection = (answers: CreateAnswers): string => {
  if (answers.source === 'cloud') {
    return `## Where the space comes from

Plitzi. This project reads the live document with the key in \`.env\`, so the space keeps being edited, published
and versioned in the builder while what serves it is this.

\`PLITZI_ENVIRONMENT=main\` follows what the builder is editing, live. Point it at a published environment for
anything real, and set \`PLITZI_REVISION\` to pin one exact version.

**The key is secret** and \`.gitignore\` already covers \`.env\`. ${
      answers.mode === 'server'
        ? 'It is the *self-hosting* key, not the public one a published page embeds — a server has no origin to state, so its credential is protected by being secret.'
        : 'This is the public *render* key: it ships in the page by design, and what keeps a copied one from working is the origin the browser states.'
    }`;
  }

  return `## Where the space comes from

This project. \`src/space/\` holds a copy of the space Plitzi gives a new account — declared as a tree, some CSS
and a palette rather than exported as a document, so it is yours to change. Every id and selector name is derived
from what is written there, so authoring it twice writes byte-identical documents.

Nothing is fetched and nothing is signed in to: there is no account, no key and no network in the picture.

\`${runCommand(answers.packageManager, 'author')}\` authors it and says what it found — warnings, suggestions, what a newer SDK changed. It
writes nothing: the declaration is the source, and \`npx plitzi space push\` puts it on a space in Plitzi when you want it
there.`;
};

const settingsSection = ({ mode, source }: CreateAnswers): string =>
  mode === 'server'
    ? `## Settings

\`.env\` holds them — what the actions sign with${source === 'cloud' ? ', the key the space is read with' : ''} — and is never committed;
\`.env.example\` names the same settings with no secret in them, and is: a fresh clone copies it to \`.env\` and fills
it in. Each script reads \`.env\` as it starts — Node's \`--env-file-if-exists=.env\`, or \`start:dev\`'s preload — before
any of the project's code loads, so every module finds them in \`process.env\`; a change to it is read on the next
start, and a deployment that sets its environment needs no file.`
    : `## Settings

\`.env\` holds them${source === 'cloud' ? ' — the public key the page renders with' : ''} and is never committed; \`.env.example\` names
them and is. Vite reads \`.env\` and hands the page only what is named \`VITE_*\` — each value of one ships in the page,
so never a secret.`;

export const readme = (answers: CreateAnswers): string => `# ${answers.name}

A Plitzi space, rendered ${answers.mode === 'server' ? 'by a server of your own (SSR + RSC)' : 'in the browser, with no server at all'}.

\`\`\`bash
${installCommand(answers.packageManager)}
${runCommand(answers.packageManager, 'start')}
${runCommand(answers.packageManager, 'visual')}   # a browser opens the page and checks it rendered
\`\`\`

${startLine(answers)}

${spaceSection(answers)}

${settingsSection(answers)}

## Folders that are not the source

- \`${CLI_DIR}/\` is the CLI's part of the project — ${answers.source === 'local' ? 'the script that authors the space, ' : ''}${answers.mode === 'server' ? 'the types plugins import' : 'the base styles of the page'}
  — kept current by \`plitzi upgrade\`, as is \`${MAIN_FILE}\`, the entry point. Everything else you write is in \`src/\`;
  \`${CLI_DIR}/README.md\` says what each of its folders is.
- \`public/\` is served to anyone who asks, as it is: every file in it is on the internet once the project is deployed.
  Pictures and files meant for every visitor go there — never a secret, a key, a private document or what only some
  visitors may read.${
    answers.mode === 'server'
      ? `
- \`${DATA_DIR}/\` is the project's own data: JSON its server reads for a provider (\`query: '/data/<file>'\`,
  \`runtime: 'server'\`) and never serves.`
      : ''
  }
- \`${PROJECT_TMP}/\` is what the project writes for itself while it runs — the plugins it builds, the port it took, test
  output. Ignored by git, and rebuilt whenever it is missing.${
    answers.mode === 'server'
      ? `
- \`${PROJECT_STATE}/\` is what the server keeps for the space: its \`kv\` (\`${KV_FILE}\`) — saved layouts, counters, cached answers — and what waits to run (\`${JOBS_FILE}\`: \`ctx.later\`, the schedules, the jobs), kept across a restart.
  The deployment's state, kept across restarts and never rebuilt; ignored by git. \`action.kv\` in \`src/config/serverOptions.ts\`
  keeps it elsewhere.`
      : ''
  }
- \`.plitzi/\` is what the CLI records about the project — the space it came from, its functions' working copy, the
  files \`create\` wrote — so \`plitzi space pull\`, \`space push\` and \`upgrade\` know where they stand. Commit it.

## The skills

\`.claude/skills/\` carries Plitzi's authoring skill, so an agent working in this repository knows how a space is
put together before it touches one, and the CLI's, so it knows what \`plitzi\` can do for it — plugins, packing,
uploading. Claude Code reads them automatically; \`AGENTS.md\` points any other agent at them.
`;

/** The project's notes as a project starts with them: what they are for, and nothing yet. */
export const projectNotes = (answers: CreateAnswers): string => `# ${answers.name} — the project's own notes

What every session working here has to know and the code does not say: how something is built, what must not be undone,
how a task here is done. Kept short and true — a note that stopped being true is deleted.

\`AGENTS.md\` and \`CLAUDE.md\` are the CLI's and \`plitzi upgrade\` replaces them; this file is the project's, and nothing
the CLI does touches it.
`;

/**
 * What any agent opening the project reads first, whichever agent it is.
 *
 * The skill in `.claude/skills/` is found by Claude Code on its own; other agents look for `AGENTS.md`. So this
 * file carries the commands, where the space is, and the rules that go wrong most — and points at the skill for the
 * rest. `CLAUDE.md` imports it, so both kinds of agent start from the same page.
 */
export const agentsFile = (answers: CreateAnswers): string => {
  const code = (value: string): string => `\`${value}\``;
  const run = (script: string): string => code(runCommand(answers.packageManager, script));
  const local = answers.source === 'local';
  const where = local
    ? `The space is ${code('src/space/')}, declared with ${code('@plitzi/sdk-authoring')}. Edit that; never the JSON it produces. A change asked of a space on Plitzi itself is made there, through the Plitzi MCP — not here. Its sketches live in the space, never in a project: worked through the MCP.`
    : 'The space lives in Plitzi and is edited in the builder (or by an agent over MCP); this project serves it. Its sketches live in the space, never in a project: worked through the MCP.';
  const commands = [
    `| ${code(installCommand(answers.packageManager))} | install |`,
    `| ${run('start')} | serve it |`,
    ...(answers.mode === 'server'
      ? [
          `| ${run('start:dev-inspect')} | serve it restarting on a save, with Node's inspector on 127.0.0.1:9229 for a debugger |`
        ]
      : []),
    ...(local
      ? [
          `| ${run('author')} | author the space and print its warnings and suggestions |`,
          `| ${run('lint:space')} | how the space's source is written: each practice to change at its file and line |`
        ]
      : []),
    `| ${run('test')} | the modules' own tests, each beside its module (\`*.test.ts\`, \`node:test\`) |`,
    `| ${run('visual')} | open the page in a browser and check it rendered |`
  ];
  const zeroWarnings = local ? `Zero warnings from ${run('author')}.` : 'Zero warnings from authoring.';
  // What holds the project's layout before it runs a line of it: the server, and the author script of a space it holds.
  const refusers = [answers.mode === 'server' ? 'The server' : '', local ? run('author') : '']
    .filter(Boolean)
    .join(' and ');
  // A phone on the Wi-Fi: what opens the page to it, and what its browser asks before a page has the microphone.
  const network = `${code('HOST=0.0.0.0')} in ${code('.env')} opens it to the network; ${code('plitzi cert')} serves it over HTTPS — over http, a phone's browser gives the page no microphone, camera or clipboard.`;
  const port =
    answers.mode === 'server'
      ? `${run('start')} serves on 8080, or on the next free port when something else holds it — printed, and written to ${code(DEV_SERVER_FILE)}, where ${code('check')}, ${code('shot')} and ${code('visual')} read it. ${code('PORT')} chooses one. ${network}`
      : `${run('start')} runs Vite on 5173, or the next free port — written to ${code(DEV_SERVER_FILE)}. ${network}`;
  const serverNotes =
    answers.mode === 'server'
      ? `- **The server is yours in ${code('src/config/serverOptions.ts')}**, not in ${code(MAIN_FILE)} — that one is the CLI's, and ${code('plitzi upgrade')} keeps it current: what the server does besides serving the space goes there (what ${code('serveProject')} wires itself is not offered)${local ? `, and the space's server actions are ${code('src/actions/')}` : ''}.\n`
      : '';
  const dataNote =
    answers.mode === 'server'
      ? `- **Data with no backend** goes in ${code(`${DATA_DIR}/*.json`)}: the server reads it and never serves it. An ${code('apiContainer')} whose ${code('runtime')} is ${code('server')} and ${code('query')} ${code('/data/products.json')} reads it, and the page arrives with it — bound as ${code('products.data.items')}, on a page or a layout, never inside a component. ${local ? `A browser provider asking for ${code('/data/…')} is refused by ${run('author')}. ` : ''}What a provider reads is in the page it renders: data a page must not carry is read in a server action, which answers only what is shown — a task of ${code('src/functions/')} reads the file with ${code('ctx.data("products.json")')}, never an import.`
      : `- **Data with no backend** goes in ${code('public/data/*.json')}, fetched by the browser — public like everything in ${code('public/')} — and read by an ${code('apiContainer')} whose ${code('query')} is ${code('/data/products.json')}.`;
  // What already lives elsewhere is the server's to reach, through adapters — never the space's documents.
  const backendNote =
    answers.mode === 'server'
      ? `\n- **Data that has a backend** — a headless CMS, a customer's SSO, the person's API or database — is reached by this server's adapters, never written into the space, which names a connector or a task: a CMS is a connector; their API, the space's own functions with ${code('ctx.fetch')} and a credential (its host in ${code('allow.hosts')}, one on this server's network in ${code('outbound.privateOrigins')}) — or, for what needs a package or ${code('process.env')} (their SDK, a database's driver), a ${code('defineFunctions')} in ${code('src/adapters/')} handed over as ${code('functions.native')} in ${code('src/config/serverOptions.ts')}, never in ${code('src/functions/')} nor ${code('src/runtime/')}, which are the space's, and which a space's function cannot call; who signs in, their roles and the tenants are ${code('adapters.users')} and ${code('adapters.tenants')} there. Native tasks and adapters are self-hosted only: ${code('space push')} takes none of them. Each case: the plitzi-cli skill's functions reference.`
      : '';
  const settingsNote =
    answers.mode === 'server'
      ? `Node reads ${code('.env')} as a script starts, before any module loads: read ${code('process.env')}, never load the file yourself.`
      : `Vite reads it and hands the page only ${code('VITE_*')}, which ships in it: never a secret.`;
  const dataFiles = answers.mode === 'server' ? `${DATA_DIR}/<file>.json` : 'public/data/<file>.json';
  const generated = [
    `- ${code(`${PROJECT_TMP}/`)} — what the project writes for itself while it runs: the plugins it built, the port it took, test output. Never committed, rebuilt when missing.`,
    ...(answers.mode === 'server'
      ? [
          `- ${code(`${PROJECT_STATE}/`)} — what the server keeps for the space: its ${code('kv')} (${code(KV_FILE)}) and what waits to run (${code(JOBS_FILE)}). The deployment's state — never committed, never rebuilt; ${code('action.kv')} and ${code('action.jobs.queue')} in ${code('src/config/serverOptions.ts')} keep it elsewhere.`
        ]
      : []),
    `- ${code('.plitzi/')} — what the CLI records about the project: where it came from, what it wrote. Committed; the CLI's to change.`
  ];

  return `# ${answers.name} — notes for agents

A Plitzi space, rendered ${answers.mode === 'server' ? 'by the server in this project (SSR + RSC)' : 'in the browser by a Vite app'}.
${where}

## Commands

| | |
| --- | --- |
${commands.join('\n')}

## This project

- **Yours is \`src/\` — but \`${MAIN_FILE}\`, the entry point — and \`${CLI_DIR}/\` is the CLI's**: \`plitzi upgrade\` replaces them, so never edit them. \`${CLI_DIR}/README.md\` says what each folder of \`src/\` is.
- **This project's own notes are ${code(PROJECT_NOTES)}** — read them before you start, and write there what the next session has to know: how something here is built, what must not be undone, how a task here is done. This file and ${code('CLAUDE.md')} are the CLI's and replaced by ${code('plitzi upgrade')}; ${code(PROJECT_NOTES)} never is.
- **What the space's people ask of every agent is ${code(SPACE_NOTES)}**, when there is one, and the skills in ${code(`${SKILLS_DIR}/space-<name>/`)}: follow the first, and read a skill before the task it is for. They are the space's, shared with everyone who works on it — ${code('plitzi space pull')} brings them and ${code('plitzi space push')} sends them — so change them only when the person asks; what only this project needs goes in ${code(PROJECT_NOTES)}.
- **Port.** ${port}
- **Settings are ${code('.env')}**, never committed; ${code('.env.example')} names them, committed — a new one goes in both. ${settingsNote}
${dataNote}${backendNote}
- **${code('public/')} is on the internet.** Every file in it is served to anyone who asks for it, as it is, the moment the project is deployed — no sign-in, no check. Never put in it a secret, a key, a ${code('.env')}, a private document, a database dump, or data only some visitors may read: that goes through a server action or a provider that checks who is asking.
${serverNotes}- **Check a page in text first:** ${code(`${runCommand(answers.packageManager, 'check')} -- / --width 1440,390`)} says whether every element is on screen, nothing overflows and the console is clean — and with ${code('--click <id>')}, what clicking one element changed, or that nothing did (${code('--fill <id>=<value>')} first, for a form) — a picture only when it says something is wrong: ${code(`${runCommand(answers.packageManager, 'shot')} -- / --width 390`)} (add ${code('--scheme dark')}; ${code('--frames 4')} to see what moves, ${code('--click <id|selector> --sheet')} for an interaction; ${code('--compare <url>')} against another site: by section, and each text measured). ${run('visual')} runs the checks as tests.
- **What the page holds, in text:** ${code(`${runCommand(answers.packageManager, 'check')} -- /products --state --element <id>`)} adds its state, every source by name and one element (what it reads, its own state, whether it is on screen); every check already lists the flows that failed. Read it instead of guessing from classes in the DOM.
${local ? `- **Be told what each save did:** ${code('npx plitzi space watch --json')}, run in the background while you edit ${code('src/space/')}, answers every save with what it changed in the space, the problems it brought and fixed, or why it stopped authoring — instead of ${run('author')} and ${run('lint:space')} after each edit.\n` : ''}
## Do not read

${[
  ...generated,
  `- A large data file — ${code(`npx plitzi data describe ${dataFiles}`)} prints its fields, their types and one row.`,
  `- The bundles in ${code('node_modules/@plitzi/*/dist/*.js')}. ${code('npx plitzi explain <name>')} says what an element, a step or a problem's code is; the ${code('.d.ts')} beside them documents the rest — search it, never read it whole.`
].join('\n')}

## Before anything else

Read ${code('.claude/skills/plitzi-authoring/SKILL.md')} — how a space is written, and the references it links to for
layouts, data, templates and flows. The types of ${code('@plitzi/sdk-authoring')} document every factory and field.
For a component of your own — a plugin — or anything about packing or uploading one, read
${code('.claude/skills/plitzi-cli/SKILL.md')} first: ${code('plitzi plugin add')} writes it in the shape everything reads.

## Keep the project clean

What you leave behind is the next reader's problem — the user's, or the next agent's. Before calling a change done:

- **Nothing unused.** Delete what you made and no longer use — a file, a page, a component, a class, a token, a data file, an import, a plugin folder. A folder's ${code('.gitkeep')} keeps it in git while it is empty; once the folder holds files it does nothing, and ${code('doctor')} and ${code('upgrade')} ask for it no more. No commented-out code, no ${code('console.log')} left from debugging, no copy of a file kept "just in case": git keeps the history.
- **Scratch goes in ${code(`${PROJECT_TMP}/`)}, or nowhere.** A one-off script, a dump, a picture to look at — never at the root or beside the source, where it reads as part of the project.
- **One of everything.** A look used twice is a class; a value used twice is a token; a block used twice is a component, and rows of data are one list. Change it where it is defined, and rename everywhere when you rename.
- **Files a reader can find.** One part per file, named after what it is, in the folder of its kind — the shape ${code('src/space/')} already has. Do not start a parallel layout of your own.
- **Leave it passing.** ${run('verify')} runs it all and prints only what fails: ${local ? `${run('author')} with zero warnings, ${run('lint:space')} clean, ` : ''}${run('typecheck')}, ${run('lint')} and the format clean, the project's own tests when it has a ${code('test')} script, and every page whole (${run('check')}, with the server up) — those for signed-in visitors too, once ${code('.env')} names an account to check them as: ${code('PLITZI_CHECK_USER')} and ${code('PLITZI_CHECK_PASSWORD')}.

## The rules that go wrong most

- Never write schema/style JSON by hand; author it. A refusal names the fix — fix the declaration; ${code('npx plitzi space fix --write')} writes the ones with a single reading.
${local ? `- To change an element, ask where it is written — ${code('npx plitzi element where <id|class|words>')} answers the file, the line and the call — and edit that call (${code('npx plitzi element edit <id> --set content="…"')} writes an attribute and checks it). People move files: never keep a note of where something is.\n` : ''}- After the ${code('@plitzi/*')} packages move, ${code('npx plitzi upgrade')}: what this project's CLI files, scripts, skills and renamed names should now be — ${code('--write')} makes it, a file you changed comes as a diff.
- Every part lives where the CLI put it: a plugin is a folder of ${code('src/plugins/')} with an ${code('index.ts')}, ${code('src/functions/')} and ${code('src/runtime/')} start at theirs, ${code('.env')} is at the root. ${code('npx plitzi doctor')} says what is out of place, with every other problem that would stop the project from installing, starting, building or pushing — where it is and what fixes it: run it after moving, renaming or rewiring files, and before a push.${refusers ? ` ${refusers} refuse${refusers.includes(' and ') ? '' : 's'} a part where nothing reads it, naming each.` : ''} The space itself is ${local ? run('author') : 'the builder'}'s, a page ${run('check')}'s. ${code('--fix')} repairs the simple ones; then run what it says next.
- ${zeroWarnings}
- Chrome shared by pages is a layout; a look used twice is a class; a block placed again with other content is a component, and rows of data are one ${code('list')} (a short menu may be a ${code('map')} in code).
- Ids are one namespace for the whole space: name what is referred to; a helper that runs more than once builds inside ${code('scope()')}.
- A file per part — the tokens, the layout, each component, each page — short enough to read whole, in ${code('src/space/')}; its ${code('index.ts')} assembles them. ${code('npx plitzi create <dir> --template catalog')} is a complete example of the shape.
- Rebuilding a page the user owns, when they ask for it: ${code('npx plitzi page import <url>')} writes its tokens, outline, the rules its classes draw (${code('styles.json')}) and lists as a start — then split it into parts and write the content. Markup the user hands you (another tool's HTML, a Bootstrap or Webflow page) is saved as an ${code('.html')} and imported the same way; Tailwind classes go through ${code('tw()')} (${code('createTw({ version: 3 })')} for v3), Markdown is a ${code('markdown')} element. It is done when ${code('npx plitzi page shot <path> --compare <url> --width 1440,390')} shows no section worse than the original: ${code('verify')} knows nothing of it. A site served from this machine needs nothing; any other needs ${code('--account')}, which signs in to the user's Plitzi account to find its domain verified on one of their spaces — ask them first. This project otherwise reaches no account.
- Elements are visible by default. One the logic REVEALS starts hidden (${code('visible')}, or ${code('visible: false')} plus a computed binding) so nothing flashes while loading; one a flag HIDES stays shown while the flag is unset.
- Inside a template a source is spelled in full (${code('apiContainer_stats')}); an attribute only resolves ${code('{{ name|filter }}')}.
- Colours are tokens with light and dark values; times carry an explicit zone and say it.
- Go through ${code('.claude/skills/plitzi-authoring/reference/review-checklist.md')} before calling a change done.
${
  local
    ? `
## Alone, or a team of agents

What the person asks, you do yourself, in this project — every command above is for that. A team of agents is for a job big enough to split, and only when the person asks for one — "with a team", "several agents", "in parallel", "subagents", "multi-agent", in any language ("con un equipo de agentes") — or agrees when you propose it: ${code('npx plitzi run start "<the ask>"')} checks the project, opens the run and says each step — you become its lead, each agent is started with ${code('npx plitzi run agent <name> --launch')}, and the person applies the result (${code('npx plitzi run finish --apply')}). The ${code('run')} and ${code('task')} commands are the team's alone: never use them on a job of your own. How a run works: ${code('.claude/skills/plitzi-cli/reference/runs-lead.md')}.
`
    : ''
}`;
};

/**
 * The credential, and the prefix it has to carry.
 *
 * Vite only exposes variables named `VITE_*` to the browser, which is a safety rail rather than a formality: a
 * client build that read a bare `PLITZI_HOST_KEY` would either find nothing or — worse, if someone "fixed" the
 * prefix — ship a server credential to every visitor. The two modes therefore name different variables, because
 * they hold different keys; a browser project whose space is its own has none.
 */
export const envFile = ({ key, environment, revision, mode, source }: CreateAnswers): string => {
  if (mode === 'server') {
    return `${
      source === 'cloud'
        ? `# The space's self-hosting key. Secret: never commit it, never ship it in a page.
# Credentials, in the builder.
PLITZI_HOST_KEY=${key}

# Which version this serves. 'main' is what the builder is editing; a published environment serves the latest
# release, and PLITZI_REVISION pins one exact version.
PLITZI_ENVIRONMENT=${environment}
${revision ? `PLITZI_REVISION=${String(revision)}` : '# PLITZI_REVISION=12'}

`
        : ''
    }${SERVER_SETTINGS}`;
  }

  return `${
    source === 'cloud'
      ? `# The space's public render key. It ships in the page by design; the origin the browser states is what
# protects it — add this project's domain to the space's allowed domains.
VITE_PLITZI_WEB_KEY=${key}
VITE_PLITZI_ENVIRONMENT=${environment}
`
      : `# What the page reads as import.meta.env.VITE_*: Vite hands it only what is named VITE_, and each value ships in the
# page — never a secret.
`
  }${CLIENT_SETTINGS}`;
};

/**
 * `.env.example`: the same settings with no secret in them — committed, where `.env` never is, so a clone knows what to
 * fill in. Its values are what the scaffold writes before `create` gives the project its keys.
 */
export const envExample = (answers: CreateAnswers): string =>
  `# The settings .env holds, with no secret in them: copy this file to .env and fill those in. Committed; .env never is.

${envFile({ ...answers, key: '' })}`;

/**
 * HTTPS while developing, in either mode: what `plitzi cert` writes, offered commented until it has.
 */
const TLS_SETTINGS = `
# HTTPS, for that tablet: over http its browser gives a page no microphone, camera or clipboard. \`plitzi cert\` makes a
# certificate for this machine and its network addresses, and sets these two.
# TLS_CERT=${TLS_CERT_FILE}
# TLS_KEY=${TLS_KEY_FILE}
`;

/**
 * What every server project is given in `.env`: the key its actions sign with — filled by `plitzi create` with one made
 * for it (`withSigningSecret`), never by the scaffold, which is the same for everybody — and the port, left to choose.
 */
const SERVER_SETTINGS = `# What the project signs with (ctx.sign): at least 32 characters, secret.
PLITZI_SIGNING_SECRET=

# Left out: 8080, or the next free port while developing.
# PORT=8080

# Left out: this machine only. 0.0.0.0 opens it to the network — a tablet on the same Wi-Fi, and anyone else on it.
# HOST=0.0.0.0
${TLS_SETTINGS}
# The secrets the space's actions and functions name — ctx.fetch's credential, a connector's: credential id → its keys.
# PLITZI_CREDENTIALS={"google":{"clientId":"…","clientSecret":"…"}}
`;

/** Where Vite listens, as a server project's `.env` says it — Vite's config reads these, not the page. */
const CLIENT_SETTINGS = `
# Left out: this machine only. 0.0.0.0 opens it to the network — a tablet on the same Wi-Fi, and anyone else on it.
# A space read from Plitzi answers that address once it is among the space's allowed domains.
# HOST=0.0.0.0
${TLS_SETTINGS}`;

/** A `.env` with the signing key `plitzi create` made for the project in its place. */
export const withSigningSecret = (env: string, secret: string): string =>
  env.replace(/^PLITZI_SIGNING_SECRET=$/m, `PLITZI_SIGNING_SECRET=${secret}`);

export const projectFiles = (answers: CreateAnswers): ProjectFiles => ({
  ...managerFiles(answers.packageManager, answers.managerVersion),
  'package.json': packageJson(answers),
  'tsconfig.json': tsconfig(answers),
  [TSCONFIG_BASE]: tsconfigBase(answers),
  ...(answers.mode === 'server' ? { [BUILD_FILE]: buildScript() } : {}),
  '.gitignore': gitignore(answers),
  'README.md': readme(answers),
  'AGENTS.md': agentsFile(answers),
  // Claude Code reads CLAUDE.md, other agents AGENTS.md: one imports the other, so there is one text to keep true.
  'CLAUDE.md': `@AGENTS.md\n@${SPACE_NOTES}\n@${PROJECT_NOTES}\n`,
  [PROJECT_NOTES]: projectNotes(answers),
  '.env': envFile(answers),
  '.env.example': envExample(answers),
  // Who works the project's runs of several agents: two developers (one on demand) and a designer to start, what each field and
  // role means inside. Committed — no secret in it — and read by runs alone: one agent at a time never reads it.
  [TEAM_FILE]: formattedJson(STARTER_TEAM)
});
