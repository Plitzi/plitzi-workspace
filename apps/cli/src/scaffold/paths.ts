/**
 * Where a project the CLI writes keeps each part of it. What the server and the authoring read too is
 * `@plitzi/sdk-shared/project`'s, said there once; what follows is the CLI's alone.
 *
 * `.plitzi/` is the other half of what is not the source: what the CLI records about the project and that travels with
 * it — where it came from (`space.json`), the functions' working copy (`functions.json`), what `create` wrote
 * (`scaffold.json`). Committed.
 */
import { CLI_DIR, PROJECT_TMP } from '@plitzi/sdk-shared/project';

/**
 * How a tsconfig's `include` reads the CLI's folder: TypeScript leaves a folder whose name starts with a dot out when it
 * is named bare (`".plitzi"` reads nothing), so its files are named under it.
 */
export const CLI_DIR_INCLUDE = `${CLI_DIR}/**/*`;

/**
 * What `npm run build` runs: the server bundled for production (`@plitzi/sdk-server/bundle`) into `BUILD_DIR`, for
 * `start:prod`. The CLI's: `plitzi upgrade` keeps it current.
 */
export const BUILD_FILE = `${CLI_DIR}/build.ts`;

/**
 * The server's adapters to the backend a project's data lives in: code \`src/config/serverOptions.ts\` imports and hands
 * over (\`adapters.users\`, \`adapters.tenants\`, \`functions.native\`). Nothing reads the folder by itself — it is the convention the CLI keeps: made
 * by \`create\`, watched by \`start:dev\`. The server's, never the space's: \`space push\` takes none of it.
 */
export const ADAPTERS_DIR = 'src/adapters';

export {
  ACTIVE_RUN_FILE,
  AUTHOR_FILE,
  BUILD_DIR,
  CLI_DIR,
  DATA_ALIAS,
  DATA_DIR,
  DEV_SERVER_FILE,
  FUNCTIONS_DIR,
  JOBS_FILE,
  KV_FILE,
  LEGACY_CLI_DIR,
  MAIN_FILE,
  PLUGIN_DECLARATION_FILE,
  PLUGIN_ENTRIES,
  PLUGIN_FUNCTIONS_DIR,
  PLUGIN_MANIFEST_FILE,
  PLUGINS_DIR,
  PROJECT_STATE,
  PROJECT_TMP,
  PUBLIC_DIR,
  RUNS_DIR,
  RUNTIME_BUNDLE,
  RUNTIME_DIR,
  RUNTIME_ENTRY,
  SERVER_RECORD_ENV,
  STATE_DIR_ENV,
  SPACE_DIR,
  SPACE_ENTRY,
  TAKEN_TENANTS_FILE,
  VENDOR_PLUGINS_DIR
} from '@plitzi/sdk-shared/project';

/**
 * The scripts that serve a project, as the scaffold writes them: `start` serves it, `start:dev` serves it and starts
 * again as its files change. A copy's checks serve it once (`start` first); a preview follows the approved work as it
 * grows (`start:dev` first).
 */
export const START_SCRIPT = 'start';
export const DEV_SCRIPT = 'start:dev';
export const SERVE_SCRIPTS = [START_SCRIPT, DEV_SCRIPT] as const;

/**
 * The project's own notes for agents — how it is built, what must not be undone — which `CLAUDE.md` and `AGENTS.md`,
 * both the CLI's, point at. The project's: `plitzi upgrade` never touches it.
 */
export const PROJECT_NOTES = 'NOTES.md';

/**
 * What the space tells every agent that works on it, as `plitzi space pull` brings it and `plitzi space push` sends it:
 * its people's, written in the builder or here. Apart from the project's own notes, which never leave the project.
 */
export const SPACE_NOTES = 'SPACE.md';

/** Where Claude Code finds a project's skills: the CLI's, and the space's own as `space-<name>/`. */
export const SKILLS_DIR = '.claude/skills';

/** The compiler options the CLI keeps up, which the project's own `tsconfig.json` extends. */
export const TSCONFIG_BASE = `${CLI_DIR}/tsconfig.base.json`;

/**
 * What runs and agents say of the project and of Plitzi, kept with the project and committed: a team reads its runs
 * again, and sends what of them is Plitzi's — a run's `feedback.md`, an agent's report, nothing of the person or the
 * project in either — to Plitzi's team to make Plitzi better. Each its own folder — a run that ended under
 * `runs/<run>/`, one agent's report (`plitzi feedback`) under `agents/<date>/` — nobody's to typecheck, lint or format.
 */
export const REPORTS_DIR = `${CLI_DIR}/plitzi-reports`;
export const RUN_REPORTS_DIR = `${REPORTS_DIR}/runs`;
export const AGENT_REPORTS_DIR = `${REPORTS_DIR}/agents`;

/** The space's server actions, a folder like the space: `index.ts` lists them for the server, one action a file. */
export const ACTIONS_DIR = 'src/actions';
export const ACTIONS_ENTRY = `${ACTIONS_DIR}/index.ts`;

/** What the server does besides serving the space: the project's configuration, never its content. */
export const SERVER_OPTIONS_FILE = 'src/config/serverOptions.ts';

/** What Playwright leaves of a run: traces, failures' pictures. */
export const VISUAL_OUTPUT = `${PROJECT_TMP}/visual`;

/** Where the project's checks keep what they read, to read again only what changed: in tmp/, never committed. */
export const CHECKS_CACHE = `${PROJECT_TMP}/plitzi-cache/checks`;

/** What the project's lint keeps (`eslint --cache --cache-location …`): file by file, blind to what a file reads. */
export const LINT_CACHE_FILE = `${CHECKS_CACHE}/eslint.json`;

/**
 * The certificate `plitzi cert` makes for this machine as its network reaches it, and its key — `TLS_CERT` and `TLS_KEY`
 * in `.env`. In `tmp/`: made again on each machine, and a key never committed.
 */
export const TLS_CERT_FILE = `${PROJECT_TMP}/tls/cert.pem`;
export const TLS_KEY_FILE = `${PROJECT_TMP}/tls/key.pem`;

/**
 * What Playwright writes where its config is not read — a spec run from elsewhere, an agent's own invocation: its last
 * run and its report. The config sends them to `tmp/`; left anywhere else, the format check failed on them.
 */
export const TEST_OUTPUTS = ['test-results', 'playwright-report'];
