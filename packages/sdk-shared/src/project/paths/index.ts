/**
 * The layout of a project `@plitzi/cli` writes, relative to its root — names alone, nothing of Node, so a browser imports
 * them too (`@plitzi/sdk-shared/project/paths`; the folder above it is Node only): the one place the CLI that writes and checks it,
 * the server that serves it (`@plitzi/sdk-server/project`) and the authoring that checks its space
 * (`@plitzi/sdk-authoring/node`'s `projectAuthoring`) read it from.
 *
 * `tmp/` is what the project writes for itself, never committed, everything in it rebuilt when it is missing — the
 * server's plugin bundles (`tmp/.sdk-plugins`) and resized pictures (`tmp/images`), both `@plitzi/sdk-server`'s
 * defaults, beside what the files below name. One folder, so a reader of the project — a person, an agent — knows at a
 * glance what is the project and what is a by-product of running it.
 */
export const PROJECT_TMP = 'tmp';

/**
 * Where `plitzi run` keeps a run of agents: each task's copy of the project lives below it. A copy holds no
 * `.env` on purpose — an agent never reads credentials — so a check run inside one says nothing of a missing one.
 */
export const RUNS_DIR = `${PROJECT_TMP}/plitzi-runs`;

/**
 * The project's one open run, named (`{ runId, since, by }`): created when a run opens, gone with it. What the project's
 * own server reads to say, while developing, that it serves the project as it is and not the agents' work.
 */
export const ACTIVE_RUN_FILE = `${RUNS_DIR}/active.json`;

/** The project's own code — its space, plugins, data, functions and server — which the server watches while developing. */
export const SOURCE_DIR = 'src';

/**
 * The CLI's own part of a project — the script that authors the space, the types its plugins import besides code, the
 * page's base styles — beside what it records (`scaffold.json`, `space.json`, `team.json`), in one folder: apart from
 * `src/`, which is the project's. `plitzi upgrade` keeps it current, and a person reads `src/` without wading through it.
 */
export const CLI_DIR = '.plitzi';

/** Where an older CLI kept its part of the project: `plitzi doctor --fix` moves it into `CLI_DIR`. */
export const LEGACY_CLI_DIR = 'plitzi';

/**
 * What authors the space and says what it found: `npm run author`, and the server's re-authoring on a save, which runs
 * it in a process of its own and is handed the documents over IPC (`--ipc`).
 */
export const AUTHOR_FILE = `${CLI_DIR}/author.ts`;

/**
 * The space, in a folder of its own — it grows a page, a layout, a component at a time — whose `index.ts` exports it as
 * `space`: what the server's entry point, the author script, the visual test and the CLI's checks import.
 */
export const SPACE_DIR = 'src/space';
export const SPACE_ENTRY = `${SPACE_DIR}/index.ts`;

/**
 * The project's own components: every folder is one, registered under its name in camelCase — `src/plugins/StatCard`
 * renders a space's `statCard` element, placed from its declaration — built from its entry (`PLUGIN_ENTRIES`) and declared by its
 * `declaration.ts`.
 */
export const PLUGINS_DIR = 'src/plugins';

/**
 * What a plugin folder is built from: `index.ts`, or `index.tsx` for one that writes its JSX there — TypeScript both,
 * and one of them, never both.
 */
export const PLUGIN_ENTRIES = ['index.ts', 'index.tsx'] as const;

/** What a plugin folder declares itself in — its type, attributes, triggers — as `plitzi plugin add` writes it. */
export const PLUGIN_DECLARATION_FILE = 'declaration.ts';

/** A plugin's server half, a folder of its own beside its component: built from its `index.ts`. */
export const PLUGIN_FUNCTIONS_DIR = 'functions';

/**
 * Plugins no source of was kept, as they were built (a project made from a space): `vendor/plugins/<type>/`, each
 * beside the manifest it was published with (`PLUGIN_MANIFEST_FILE`).
 */
export const VENDOR_PLUGINS_DIR = 'vendor/plugins';

/** What `plitzi plugin pack` writes beside a plugin's bundle: its version, its files, and the elements it provides. */
export const PLUGIN_MANIFEST_FILE = 'plugin-manifest.json';

/** A runtime that came across built only (a project made from a space): run as it was built. */
export const RUNTIME_BUNDLE = 'vendor/runtime.bundle';

/** Served to anyone as it is: pictures, a favicon — every file in it is on the internet once the project is deployed. */
export const PUBLIC_DIR = 'public';

/**
 * The project's own data, server mode: JSON its server reads (`dataDir`) and never serves — a provider asks for
 * `/data/<file>` on the server. A project with no server keeps it in `public/data/`, where the browser fetches it.
 */
export const DATA_DIR = 'src/data';

/**
 * How code names a file of the project's data wherever it is written from: `@data/posts.json` is `src/data/posts.json`
 * — mapped by the CLI's tsconfig and by the builder's editor. For what a type says (`typeof import('@data/posts.json')`):
 * a function reads its data with `ctx.data`, and the functions' build refuses importing it.
 */
export const DATA_ALIAS = '@data/';

/**
 * Where a project's own data answers: a provider whose `query` is `/data/<file>` reads `<file>` from the folder the
 * server keeps it in (`dataDir`), which is never served — so only a provider resolved on the server reads it. The
 * server's resolver and the authoring check that refuses a browser read hold the same prefix.
 */
export const PROJECT_DATA_PREFIX = '/data/';

/** What the server does besides serving the space: the project's configuration, never its content. */
export const SERVER_OPTIONS_FILE = 'src/config/serverOptions.ts';

/** The project's own server code — the tasks and `/fn/` routes `defineFunctions` declares — built at boot. */
export const FUNCTIONS_DIR = 'src/functions';

/**
 * The space's runtime — its own server code, run as a process of its own on Plitzi and by the project's server in its
 * process — a folder like the space, whose `index.ts` exports it.
 */
export const RUNTIME_DIR = 'src/runtime';
export const RUNTIME_ENTRY = `${RUNTIME_DIR}/index.ts`;

/** The space's server actions, a folder like the space: `index.ts` lists them for the server, one action a file. */
export const ACTIONS_DIR = 'src/actions';

/** The space's connectors, one JSON manifest each. */
export const CONNECTORS_DIR = 'src/connectors';

/**
 * The server's adapters to the backend a project's data lives in: code `src/config/serverOptions.ts` imports and hands
 * over (`adapters.users`, `adapters.tenants`, `functions.native`). The server's, never the space's: `space push` takes
 * none of it.
 */
export const ADAPTERS_DIR = 'src/adapters';

/**
 * The folders of the server's own code: what a development server starts again on (`plitzi-server dev`), and what a save
 * of never authors the space again. The space and the plugins are not among them — the running server follows those.
 */
export const SERVER_CODE_DIRS = [
  'src/config',
  ACTIONS_DIR,
  CONNECTORS_DIR,
  FUNCTIONS_DIR,
  RUNTIME_DIR,
  ADAPTERS_DIR
] as const;

/**
 * The project's entry point — the page server, or the Vite app — in `src/`, where an entry point is looked for. The
 * CLI's all the same: `plitzi upgrade` keeps it current, and what a project changes goes in `src/config/serverOptions.ts`.
 */
export const MAIN_FILE = 'src/main.ts';

/**
 * What `npm run build` bundles the server into (`@plitzi/sdk-server/bundle`), for `start:prod` to run with no TypeScript
 * in the process: its entry point and the modules the server imports by their path, named as their sources are —
 * `src/main.ts` is `dist/main.js`, `src/runtime/index.ts` is `dist/runtime/index.js` — and what they share in `chunks/`.
 */
export const BUILD_DIR = 'dist';

/**
 * What the running server keeps for the space — its `kv`: saved layouts, counters, a source's cached answer. Not
 * committed either, but not a by-product: it is the deployment's state, so it is never rebuilt and `tmp/` is no place
 * for it. A deployment that keeps it elsewhere says so in `src/config/serverOptions.ts` (`action.kv`).
 */
export const PROJECT_STATE = 'state';

/** The `kv` a project's server keeps, as one JSON file (`createFileKv`). */
export const KV_FILE = `${PROJECT_STATE}/kv.json`;

/**
 * The job queue a project's server keeps beside its `kv` — what `ctx.later`, the schedules and the functions' jobs wait
 * in — as one JSON file (`createFileJobQueue`): a job due while the server was down runs once it is back.
 */
export const JOBS_FILE = `${PROJECT_STATE}/jobs.json`;

/**
 * The tenants a project's server keeps when the space serves tenants — the directory a request's tenant resolves
 * through and the store the `tenant.*` tasks write — as one JSON file (`createFileTenants`), unless
 * `src/config/serverOptions.ts` hands it `tenants` of its own.
 */
export const TENANTS_FILE = `${PROJECT_STATE}/tenants.json`;

/**
 * The tenants a space was taken out of Plitzi with (`plitzi create --from`, `TakenTenant`): committed, and what
 * `TENANTS_FILE` starts with while there is none — so the project serves them from its first start, and a state wiped
 * serves them again.
 */
export const TAKEN_TENANTS_FILE = `${CLI_DIR}/tenants.json`;

/**
 * What `plitzi functions later` asks the project's running server, and where it answers: the server holds its queue's
 * file, so a run set for later is read and started now through it — a spec of a show waited five real minutes a pass.
 */
export const LATER_ASK_FILE = `${PROJECT_TMP}/later-ask.json`;
export const LATER_ANSWER_FILE = `${PROJECT_TMP}/later-answer.json`;

/** The port the server took and the name its `/health` answers with: what `check`, `shot` and `visual` find it by. */
export const DEV_SERVER_FILE = `${PROJECT_TMP}/dev-server.json`;

/**
 * Where a project's server writes its record instead of \`DEV_SERVER_FILE\`, when this variable says: the visual suite's
 * own server keeps its record apart, so the one a person runs is still what \`check\` and \`shot\` find.
 */
export const SERVER_RECORD_ENV = 'PLITZI_SERVER_RECORD';

/**
 * Where a project's server keeps what it holds instead of \`PROJECT_STATE\` — its \`kv\` and its job queue, when the
 * project names no store of its own — and where a store the project opens itself should go too: the visual suite's own
 * server keeps its own state, as it keeps its own record. One file is held by one process: its server beside a
 * person's open one was refused ("createFileKv … is in use"), and a run read \`PLITZI_KV_FILE\` — the jobs' file
 * followed it unsaid — as dead beside a sqlite \`kv\`, and its suite ran the person's queued jobs.
 */
export const STATE_DIR_ENV = 'PLITZI_STATE_DIR';

/**
 * A JSON file naming one element to draw alone — `{ "element": "planCard", "copies": [{ … }, { … }] }`, a component of
 * the space or an element type, each copy with its props or attributes — for which the project's authored space gets a
 * page of its own at `PREVIEW_SLUG`, with no layout. Set only for a server started for that (`plitzi task look
 * --alone`): a plugin or a component no page places yet, looked at like any page — a run's reviewers wrote probe pages
 * in their scratch to see one.
 */
export const PREVIEW_FILE_ENV = 'PLITZI_PREVIEW_FILE';

/** Where the page of `PREVIEW_FILE_ENV` answers. */
export const PREVIEW_SLUG = 'plitzi-preview';

/** The id each copy on that page is drawn with — `plitzi-preview-1`, `-2`… — what a look or a measure names it by. */
export const previewCopyId = (index: number): string => `${PREVIEW_SLUG}-${String(index + 1)}`;
