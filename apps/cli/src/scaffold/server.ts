import {
  ACTIONS_ENTRY,
  ADAPTERS_DIR,
  DATA_DIR,
  FUNCTIONS_DIR,
  JOBS_FILE,
  KV_FILE,
  MAIN_FILE,
  SERVER_OPTIONS_FILE
} from './paths';

import type { CreateAnswers, ProjectFiles } from './types';

/**
 * The server-mode entry point: a page server of this project's own — `serveProject` from `@plitzi/sdk-server/project`,
 * which wires everything else from where the project keeps it. What is the project's is its space (`src/space/`, read
 * by `authorProjectSpace`), its actions and its options — and the file is short enough to read whole. A fix to the
 * server arrives with the package.
 */

export type ServerMainOptions = {
  source: CreateAnswers['source'];
  /** What `/health` answers with for a space read from Plitzi; a local one is named by its own permanent URL. */
  name: string;
  /** Whether the space's server actions run here (`src/actions/`): a local space's, or a cloud one's taken out with it. */
  actions: boolean;
};

/** One import line, broken over lines the way Prettier would once it is longer than the project's 120 columns. */
const namedImport = (names: readonly string[], from: string, type = false): string => {
  const keyword = type ? 'import type' : 'import';
  const line = `${keyword} { ${names.join(', ')} } from '${from}';`;

  return line.length <= 120 ? line : `${keyword} {\n  ${names.join(',\n  ')}\n} from '${from}';`;
};

/** A string as the project's Prettier writes one: in single quotes. */
const quoted = (text: string): string => `'${text.replace(/['\\]/g, char => `\\${char}`)}'`;

/** The call to the server, on one line while it fits the project's 120 columns — a property a line once it does not. */
const serveCall = (properties: readonly string[]): string => {
  const line = `await serveProject({ ${properties.join(', ')} });`;

  return line.length <= 120 ? line : `await serveProject({\n  ${properties.join(',\n  ')}\n});`;
};

/** What a local project's entry point says besides: where its space is read, and when. */
const LOCAL_DOC = `
 * The space is \`src/space/index.ts\`'s \`space\`, read and authored when the server asks for it, once the project's layout
 * is checked: a project laid out wrong, or a space that does not author, is said as a report — every problem and its
 * fix — and the process exits with 1.`;

/** What a cloud project's entry point says besides: where its space is, and what names the server. */
const CLOUD_DOC = `
 * The space stays in Plitzi, read with \`PLITZI_HOST_KEY\`; \`name\` is what \`/health\` answers with.`;

/** What the entry point says of itself: whose it is, and where what it does is said. */
const mainDoc = (local: boolean): string => `/**
 * The project's page server. \`serveProject\` wires the rest from where this project keeps it — its plugins, its
 * functions and runtime, \`public/\`, \`${DATA_DIR}/\`, the \`kv\` in \`${KV_FILE}\`, the port — and, while developing,
 * authors the space again on a save and reloads the open pages (\`@plitzi/sdk-server\`'s README, "Projects").${local ? LOCAL_DOC : CLOUD_DOC}
 * It runs in the project's root, as its scripts start it — \`.env\` there is read before anything here loads
 * (\`--env-file-if-exists=.env\`; \`start:dev\` preloads it, \`@plitzi/sdk-server/env\`).
 *
 * This file is the CLI's: \`plitzi upgrade\` keeps it current. What the server does besides is
 * \`${SERVER_OPTIONS_FILE}\`.
 */`;

/**
 * The server-mode `src/main.ts`, for a project of its own and for one made from a space alike: the same server, port,
 * health, reloads and settings. What a project may hold besides — a runtime, plugins built only — is found by
 * `serveProject` where it lands, so one template serves every project and `plitzi upgrade` keeps it current in all of
 * them.
 */
export const serverMain = ({ source, name, actions }: ServerMainOptions): string => {
  const local = source === 'local';
  const ownImports = [
    ...(actions ? [namedImport(['actions', 'connectors'], './actions/index.ts')] : []),
    namedImport(['serverOptions'], './config/serverOptions.ts')
  ];
  // The space read and authored when the server asks for it — once the project's layout is checked — so whatever
  // refuses it is said as a report; or Plitzi's, named for `/health`.
  const spaceProperty = local ? 'space: authorProjectSpace' : `cloud: { name: ${quoted(name)} }`;
  const authoringImports = local ? `\n${namedImport(['authorProjectSpace'], '@plitzi/sdk-authoring/node')}\n` : '';

  return `import { serveProject } from '@plitzi/sdk-server/project';
${authoringImports}
${ownImports.join('\n')}

${mainDoc(local)}
${serveCall([spaceProperty, ...(actions ? ['actions', 'connectors'] : []), 'serverOptions'])}
`;
};

/** What a local project's server options say about its actions — the server runs them itself. */
const ACTION_OPTIONS_DOC = ` * - \`action: { limits: { maxRequests, timeoutMs } }\` — a server action reading many sources: 20 requests and 10 s a
 *   run by default. \`action.kv\` — where \`kv\` keeps what it writes: \`${KV_FILE}\` by default; \`action.jobs.queue\` —
 *   where \`ctx.later\`, the schedules and the jobs wait: \`${JOBS_FILE}\` by default (\`createSqliteJobQueue\`, a database's).
`;

/**
 * What the project's server does besides serving the space, in a file of the project's own: `src/main.ts` is the CLI's
 * — `plitzi upgrade` keeps it current — and a server that needed its images, its actions' limits or its `kv` had to edit
 * it, and port the edit by hand at every upgrade.
 */
const serverOptionsModule = (
  local: boolean
): string => `import type { ProjectServerOptions } from '@plitzi/sdk-server/project';

/**
 * What this project's server does besides serving the space — yours. \`${MAIN_FILE}\` is the CLI's (\`plitzi upgrade\`
 * keeps it current) and hands these to \`serveProject\`, which wires the space, its plugins, its files and its code
 * itself — those are not offered here (\`ProjectServerOptions\`), and the space's actions and connectors are \`${ACTIONS_ENTRY}\`.
 * The ones a project reaches for:
 *
 * - \`adapters: { users }\` — who signs in: their accounts (\`src/adapters/\`, any backend), sessions kept here.
 * - \`images: { domains: ['images.example.com'] }\` — pictures from those hosts resized here, with \`sharp\` installed.
${local ? ACTION_OPTIONS_DOC : ''} * - \`rsc: { elementTimeoutMs }\` — how long a section resolved on the server is waited for: 5 s by default.
 * - \`devMode\` — the development build, the dev tools, a public action's trace: on unless \`NODE_ENV\` is \`production\`.
 *   \`devMode: false\` keeps them off wherever the server is started, \`NODE_ENV\` or not. \`livePages\` follows it.
 * - \`spaceMaintenance: { message, until }\` — the space under maintenance: every page its maintenance page (503),
 *   nothing of it run. From the environment, switched with a restart:
 *   \`spaceMaintenance: process.env.MAINTENANCE ? { message: process.env.MAINTENANCE_MESSAGE } : undefined\`.
 * - \`onListening: async ({ url }) => { await fetch(url); }\` — run once the server answers: here, its home
 *   asked once, so the first visitor does not wait for its sources cold. Not awaited; a failure is said.
 */
export const serverOptions: ProjectServerOptions = {};
`;

/** The space's server actions, in a file of the project's own that `src/main.ts` hands to the server. */
const actionsModule = (): string => `import { actionsIn } from '@plitzi/sdk-authoring/node';

import type { ActionEntry } from '@plitzi/sdk-authoring';
import type { ActionLookups } from '@plitzi/sdk-actions';

type Connector = NonNullable<Awaited<ReturnType<NonNullable<ActionLookups['getConnector']>>>>;

/**
 * The space's server actions — what a page asks the server to do (\`runServerAction\`), what feeds a provider before the
 * HTML (\`apiContainer({ runtime: 'server', action })\`), what runs on a clock (a \`schedule\` trigger). One
 * \`defineAction({ … })\` from \`@plitzi/sdk-authoring\` each, a domain a file beside this one (\`rooms.ts\`) — found by
 * \`actionsIn\`, whatever each file exports: nothing to list here. \`${MAIN_FILE}\` hands them to the server.
 */
export const actions: ActionEntry[] = await actionsIn(new URL('./', import.meta.url));

/** The connectors those actions call, by id — a connector's manifest, as Plitzi keeps one. */
export const connectors = new Map<string, Connector>();
`;

export const serverFiles = (answers: CreateAnswers): ProjectFiles => ({
  [MAIN_FILE]: serverMain({
    source: answers.source,
    name: answers.name,
    actions: answers.source === 'local' || Boolean(answers.fromSpace)
  }),
  // There from the start, for \`start:dev\` to watch: what it is, \`.plitzi/README.md\` says.
  [`${FUNCTIONS_DIR}/.gitkeep`]: '',
  // The server's adapters to the backend the data lives in, handed over in serverOptions: self-hosted only.
  [`${ADAPTERS_DIR}/.gitkeep`]: '',
  // The project's own data: read by its server, never served.
  [`${DATA_DIR}/.gitkeep`]: '',
  // Served to anyone as it is: pictures, a favicon.
  'public/.gitkeep': '',
  [SERVER_OPTIONS_FILE]: serverOptionsModule(answers.source !== 'cloud'),
  ...(answers.source === 'cloud' ? {} : { [ACTIONS_ENTRY]: actionsModule() }),
  // A project made from a space: the folders its actions and connectors are, there for `start:dev` to watch.
  ...(answers.fromSpace ? { 'src/connectors/.gitkeep': '' } : {})
});
