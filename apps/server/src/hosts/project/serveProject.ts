import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { fleetJobQueue, fleetKv } from '@plitzi/sdk-actions';
import { createFileJobQueue } from '@plitzi/sdk-actions';
import { credentialsFromEnv } from '@plitzi/sdk-actions';
import { createFileKv } from '@plitzi/sdk-actions';
import { loadFunctions } from '@plitzi/sdk-actions/functions';
import { loadRuntime, loadRuntimeModule } from '@plitzi/sdk-actions/runtimes';
import { serveRuntime } from '@plitzi/sdk-actions/runtimes';
import { reservePort } from '@plitzi/sdk-kernel/http';
import { closeOnSignals } from '@plitzi/sdk-kernel/http';
import { isFleetWorker } from '@plitzi/sdk-kernel/http';
import { consoleLogger, forgetAdvice, onAdvice, readAdvice } from '@plitzi/sdk-kernel/log';
import { reachOwnServer } from '@plitzi/sdk-kernel/outbound';
import { isRecord } from '@plitzi/sdk-shared/helpers';
import {
  assertProjectLayout,
  DATA_DIR,
  DEV_SERVER_FILE,
  FUNCTIONS_DIR,
  JOBS_FILE,
  KV_FILE,
  PROJECT_STATE,
  PROJECT_TMP,
  PUBLIC_DIR,
  RUNTIME_BUNDLE,
  RUNTIME_ENTRY,
  SERVER_RECORD_ENV,
  STATE_DIR_ENV,
  projectMark,
  projectModule,
  projectRoot
} from '@plitzi/sdk-shared/project';
import { RUN_REPORTS_ENV, RUN_STATUS_ENV } from '@plitzi/sdk-shared/runs';
import { EMPTY_SCHEMA } from '@plitzi/sdk-shared/schema';
import { EMPTY_STYLE_SCHEMA } from '@plitzi/sdk-shared/style';

import { LOOPBACK, addressesFor, localAddress, oauthCallbackOrigin, reachedBy, tlsFromEnv, urlHost } from './address';
import { runReportStage, runStatusStage, watchAgentRuns } from './agentRuns';
import { projectAuthSettings, projectUsers } from './auth';
import { oauthFacts, startupBanner } from './banner';
import { cloudAdapters, cloudSource, environmentFromEnv, environmentText } from './environment';
import { watchLaterAsks } from './laterAsks';
import { openLiveScreen } from './liveScreen';
import { maintainedSpace, projectMaintenance } from './maintenance';
import { projectPlugins, watchProjectPlugins } from './plugins';
import { ADVICE_PART, adviceLines, projectLogger } from './projectLog';
import { PROJECT_SPACE_ID, projectResolution } from './resolution';
import { createSpaceFailure } from './spaceFailure';
import { startupAdvice } from './startupAdvice';
import { projectTenants, readTakenTenants } from './tenants';
import { SPACE_PART, watchSpace } from './watchSpace';
import { createJsonAdapters } from '../../adapters/jsonAdapters';
import { createSpaceAdapters } from '../../adapters/space';
import { createPlatform } from '../../core/platform';
import { ownVersion } from '../../helpers/ownVersion';

import type { ProjectSpaceMaintenance } from './maintenance';
import type { AuthoredDocuments } from './watchSpace';
import type { AuthSettings } from '../../core/auth/createAuth';
import type { ServerAdapters } from '../../core/createServer';
import type { PlatformConfig } from '../../core/platform';
import type { SSRServer } from '../../types';
import type { FileJobQueue } from '@plitzi/sdk-actions';
import type { FileKv } from '@plitzi/sdk-actions';
import type { FunctionsConfig } from '@plitzi/sdk-actions/functions';
import type { SpaceAdapter } from '@plitzi/sdk-kernel/types';
import type { ConnectorManifest } from '@plitzi/sdk-shared';
import type { ActionEntry } from '@plitzi/sdk-shared';

/** What `serveProject` sets itself, from the project's layout — so never the project's options'. */
type SetByProject = 'port' | 'health' | 'adapters' | 'plugins' | 'publicDir' | 'dataDir' | 'functions' | 'action';

/**
 * What a project's server does besides serving its space — its `src/config/serverOptions.ts`: what `createPlatform`
 * takes, but for what `serveProject` wires from the project's layout — the space's adapter among it, whose actions are
 * the project's `src/actions/`. `logLevel` and `logger` are the project's to change; `action.kv` too. So are `devMode` and
 * `livePages`, which follow `NODE_ENV` when left out — on unless it is `production`. A deployment started without it (a
 * container's `CMD`, a process manager with no environment) says `devMode: false` here, and a public action answers
 * with its output alone, never the trace of every step.
 */
export type ProjectServerOptions = Partial<Omit<PlatformConfig, SetByProject | 'auth'>> & {
  /**
   * What the project brings from outside, beside the space's own adapters (which `serveProject` wires from the
   * project's layout): its people, `users` (`UsersAdapter`) — who they are, and their backend's events, their sessions
   * kept in `state/sessions.db` unless it says where — and its tenants, `tenants` (`TenantsAdapter`), when a backend
   * keeps them instead of `state/tenants.json`. A space read from Plitzi resolves its tenants there, and this is said once.
   */
  adapters?: Pick<ServerAdapters, 'users' | 'tenants'>;
  /**
   * How the credentials of `adapters.users` are made, where the project says more than its server holds
   * (`AuthSettings`): the keys (`state/auth-keys.json` or `PLITZI_TOKEN_KEYS`), the issuer (`PUBLIC_URL`) and the secret
   * (from `PLITZI_SIGNING_SECRET`) are filled in.
   */
  auth?: Partial<AuthSettings>;
  action?: PlatformConfig['action'];
  /**
   * Of the functions, what is the project's to say: `oauth.callbackOrigin`, the one address OAuth providers send a
   * visitor back to — `PUBLIC_URL` when it is HTTPS; else, while developing, this machine's loopback, and in production
   * the address each visitor's request came on. A name of its own for a sign-in another device starts while developing
   * (`https://aiko.example.com:8080`, `process.env.OAUTH_CALLBACK_ORIGIN`).
   *
   * And `native`: the deployment's own tasks and routes — its adapters to the backend the data lives in (`src/adapters/`
   * by convention), trusted, run in this process with whatever they import (an HTTP client, a database's driver). They
   * are the server's, not the space's: served beside `src/functions/` and the runtime's, never pushed to Plitzi.
   */
  functions?: Pick<FunctionsConfig, 'oauth' | 'native'>;
  /**
   * The project's space under maintenance while this is on: every page its maintenance page — the page of type
   * `maintenance` — with a 503 nothing caches nor indexes, and nothing of it run (no action, function, job or schedule).
   * `true` or `false`, or `{ enabled, message, until }`: `message` what visitors read (`{{ maintenance.message }}`),
   * `until` when it is expected to end (ISO, also `Retry-After`). Read from the environment, it switches with a restart:
   * `spaceMaintenance: { enabled: process.env.MAINTENANCE === 'on', message: process.env.MAINTENANCE_MESSAGE }` — an
   * empty value is unsaid. Refused at start where the space has no maintenance page, or is read from Plitzi (which puts
   * it under maintenance itself). Apart from `maintenance`, the deployment's own, answered with the server's page.
   */
  spaceMaintenance?: ProjectSpaceMaintenance;
  /**
   * Run once the server answers — `main.ts` is the CLI's, so this is where a project does something then: ask its home
   * once, so the first visitor does not wait for its sources to answer cold. Not awaited: the server is already up, and
   * what it does is said if it fails, never lost. Run by the process that speaks for the project, once — not by each of
   * a fleet's workers.
   */
  onListening?: (served: { url: string; server: SSRServer }) => void | Promise<void>;
};

/** A space authored in the project — `authorProjectSpace` of `@plitzi/sdk-authoring/node` — and what it warned of. */
export type ProjectSpace = AuthoredDocuments & { warnings?: readonly { message: string }[] };

/**
 * The errors whose message is the whole report — every problem, where it is and what to write instead — and whose
 * stack would only point inside the SDK: the project's root, its layout, a space module with no space, a space that does
 * not author, a state file another server of the folder holds. Told by name, since each package that throws one carries its own copy of the class.
 */
const REPORTS: ReadonlySet<string> = new Set([
  'ProjectRootError',
  'ProjectLayoutError',
  'ProjectSpaceError',
  'SpaceRefusedError',
  // An element asked to be drawn alone (`PREVIEW_FILE_ENV`) that cannot be: what there is to draw instead.
  'SpacePreviewError',
  // A state file another server of the folder holds: who, and how to stop it.
  'FileInUseError'
]);

export const isStartupReport = (error: unknown): error is Error => error instanceof Error && REPORTS.has(error.name);

/**
 * A second server of the project, started while the first runs, said as what it is: the project already served, where,
 * since when, and how to stop it — where it said a state file was in use by a process, with a stack (the maintainer: "debería
 * ser más amigable"). Undefined for a holder that serves nothing, whose own report is said as it is.
 */
export const alreadyServed = (error: Error): string | undefined => {
  const holder: unknown = Reflect.get(error, 'holder');
  if (error.name !== 'FileInUseError' || !isRecord(holder) || typeof holder.serves !== 'string') {
    return undefined;
  }

  const port = new URL(holder.serves).port;
  const since = typeof holder.since === 'string' ? holder.since.slice(11, 16) : '';

  return [
    `This project is already running at ${holder.serves}${typeof holder.pid === 'number' ? ` (process ${String(holder.pid)}${since ? `, since ${since} UTC` : ''})` : ''}.`,
    `Open it there — or stop it before starting another: Ctrl+C in its terminal, or plitzi server stop${port ? ` --port ${port}` : ''}.`
  ].join('\n');
};

type ServeProjectBase = {
  /** The space's server actions (`src/actions/`), found by their id. Left out, the server runs none. */
  actions?: readonly ActionEntry[];
  /** The connectors those actions call, by id. */
  connectors?: ReadonlyMap<string, ConnectorManifest>;
  /** `src/config/serverOptions.ts`: spread before what `serveProject` wires, which wins where both say something. */
  serverOptions?: ProjectServerOptions;
};

export type ServeProjectOptions = ServeProjectBase &
  (
    | {
        /**
         * The space, held in the project: authored once its layout is checked — `authorProjectSpace` of
         * `@plitzi/sdk-authoring/node` — served from memory, and, while developing, authored again on a save.
         */
        space: () => ProjectSpace | Promise<ProjectSpace>;
        cloud?: never;
      }
    | {
        /**
         * The space stays in Plitzi, read with `PLITZI_HOST_KEY` (and `PLITZI_ENVIRONMENT`, `PLITZI_REVISION`,
         * `PLITZI_SERVER_URL`): `name` is what `/health` answers with — no space document says it here.
         */
        cloud: { name: string };
        space?: never;
      }
  );

/** The project's server, running. */
export type ServedProject = {
  server: SSRServer;
  /** Where this machine reaches it, as `tmp/dev-server.json` records it: `http://127.0.0.1:<port>`, `https` with a certificate. */
  url: string;
  /** Stops watching, closes the server and the runtime — what a signal does, for a caller that stops it itself. */
  close: () => Promise<void>;
};

/** The one space a project's server serves, which is the one it runs the actions on a clock for. */
const SPACE_ID = PROJECT_SPACE_ID;

/** What a run reads of the project's space: its `src/actions/`, `src/connectors/` and credentials. */
const projectRuns = (
  actions: readonly ActionEntry[],
  connectors: ReadonlyMap<string, ConnectorManifest>,
  credentials: Readonly<Record<string, Record<string, string>>>
): SpaceAdapter => ({
  // The project's own: a self-hosted space has no credential store but its environment (`PLITZI_CREDENTIALS`), and
  // every credential there is its author's.
  credential: (_spaceId, identifier) =>
    Promise.resolve(
      Object.hasOwn(credentials, identifier) ? { kind: 'custom', values: credentials[identifier] } : undefined
    ),
  // The list: the server finds one action in it by its id.
  actions: () => Promise.resolve([...actions]),
  connector: (_spaceId, connectorId) => Promise.resolve(connectors.get(connectorId)),
  scheduled: () => Promise.resolve([SPACE_ID])
});

/**
 * The space this project serves, authored from its own source — or Plitzi's, named for `/health`.
 *
 * While developing, one that does not author is not the end of the server: it comes up saying why (`spaceFailure`),
 * named after the project's folder, and serves the space the first time a save authors. A deployment refuses to start.
 */
const spaceToServe = async (
  { space, cloud }: ServeProjectOptions,
  developing: boolean,
  root: string
): Promise<{ space?: ProjectSpace; failure?: string; name: string }> => {
  if (!space) {
    return { name: cloud.name };
  }

  try {
    const authored = await space();

    return { space: authored, name: authored.schema.definition.permanentUrl };
  } catch (error) {
    if (!developing) {
      throw error;
    }

    // A refusal is the whole report already; anything else is the project's code, and its stack is what finds it.
    const said = isStartupReport(error)
      ? error.message
      : error instanceof Error
        ? (error.stack ?? error.message)
        : String(error);

    return { failure: said, name: path.basename(root) };
  }
};

/** What is served of a space that has not authored yet: nothing — every page answers with why (`spaceFailure`). */
const NOTHING_AUTHORED: AuthoredDocuments = { schema: EMPTY_SCHEMA.schema, style: EMPTY_STYLE_SCHEMA };

/** The most advice `/health` answers with: past it, what is first is enough to start on. */
const ADVICE_SAID = 50;

const startProject = async (options: ServeProjectOptions): Promise<ServedProject> => {
  const { actions, connectors = new Map<string, ConnectorManifest>(), serverOptions: given = {} } = options;
  const { onListening, adapters: givenAdapters, auth: givenAuth, spaceMaintenance, ...serverOptions } = given;
  const ownTenants = givenAdapters?.tenants;
  const root = projectRoot();
  const developing = process.env.NODE_ENV !== 'production';
  /**
   * The environment a space held in the project is served as: the draft (`main`) while it is being written, and in
   * production a release (`production`) — what `dist/` holds changes only with a deploy, so its pages are kept as a
   * published environment's are, and its kv, jobs and tenants are apart from development's. `PLITZI_ENVIRONMENT` names
   * another (`staging`).
   */
  const environment = environmentFromEnv(developing ? 'main' : 'production');
  // Laid out where the server would read nothing — a plugin it cannot build, code in a misnamed folder, `.env` in
  // `src/` — it does not start: every error said at once, never a page short of a part, nor a boot that fails on the first.
  const layout = assertProjectLayout(root, { mode: 'server', space: options.space ? 'local' : 'cloud' });
  // Said once the port answers, each with what to change: kept from here on, beside what the server meets as it runs.
  forgetAdvice();
  const advice = startupAdvice();
  // What works and should not stay is said while developing; a deployment's log is not where a project is changed.
  if (developing) {
    advice.layout(layout);
  }

  // Loopback unless told otherwise: a container publishes a port only from an address it listens on (`HOST=0.0.0.0`).
  const host = process.env.HOST ?? '127.0.0.1';
  // `PORT` set: that port, and an error if it is taken. Not set, while developing: 8080 or the next free one.
  // Reserved while developing, until it answers: a run's copies start their servers at once, and each found 8080 free.
  const reserved = !process.env.PORT && developing ? await reservePort(8080, host) : undefined;
  const port = process.env.PORT ? Number(process.env.PORT) : (reserved?.port ?? 8080);
  const tls = serverOptions.tls ?? tlsFromEnv(root);
  // The scheme it answers on: with a certificate it serves HTTPS only, and every address it gives says so.
  const scheme = tls ? 'https' : 'http';
  const localUrl = `${scheme}://${urlHost(localAddress(host))}:${String(port)}`;
  const reached = reachedBy(addressesFor(host), tls);
  const network = reached.names.map(address => `${scheme}://${urlHost(address)}:${String(port)}`);
  /**
   * Where people reach this server: `PUBLIC_URL` behind a proxy; open to the network, the address another device uses
   * — what an OAuth provider sends a tablet back to; this machine's otherwise.
   */
  const publicUrl = (process.env.PUBLIC_URL ?? network.at(0) ?? localUrl).replace(/\/+$/, '');
  // Its own requests to that address — a runtime calling its own MCP — reach it here, whatever certificate it serves.
  if (tls && process.env.PUBLIC_URL === undefined) {
    await reachOwnServer({ publicUrl, listener: { host: localAddress(host), port }, cert: tls.cert });
  }

  const { space, failure, name } = await spaceToServe(options, developing, root);
  const plugins = await projectPlugins(root);
  // What the server serves of a space held in the project: replaced, while developing, by each save authored again.
  const held: { documents?: AuthoredDocuments } | undefined = options.space
    ? { ...(space ? { documents: { schema: space.schema, style: space.style } } : {}) }
    : undefined;
  const spaceFailure = createSpaceFailure();
  // Said by the process that was started: in production every worker runs this file too, and would say it again.
  const speaks = !isFleetWorker();
  // In a terminal, how the space authors and what to improve are said in one place, each time as they are now.
  const screen = developing && speaks ? openLiveScreen() : undefined;
  if (failure !== undefined) {
    spaceFailure.fail(failure);
  }
  const authoring = [
    ...(failure === undefined
      ? []
      : [`[author] ${failure}`, '[author] The server is up: fix the space and save, and the page loads it.']),
    ...(speaks ? (space?.warnings ?? []) : []).map(warning => `[author] ${warning.message}`)
  ];
  if (screen) {
    screen.show(SPACE_PART, authoring.length === 0 ? [] : ['', ...authoring.flatMap(line => line.split('\n'))]);
  } else {
    authoring.forEach(line => (failure === undefined ? console.warn(line) : console.error(line)));
  }

  const stateDir = path.resolve(root, process.env[STATE_DIR_ENV] || PROJECT_STATE);
  const taken = held ? readTakenTenants(root, advice.takenTenantsUnread) : [];
  if (ownTenants && taken.length > 0) {
    advice.takenTenantsUnserved();
  }

  const tenants = held
    ? (ownTenants ??
      projectTenants({ stateDir, spaceId: SPACE_ID, environment, documents: () => held.documents, taken }))
    : undefined;
  advice.unzonedSchedules(actions ?? []);
  if (!held && ownTenants) {
    advice.tenantsUnused();
  }

  // Its people, with what this server holds for whatever the project did not say: their sessions in `state/`, their
  // keys and secret.
  const people = givenAdapters?.users ? await projectUsers(givenAdapters.users, { stateDir }) : undefined;
  const authSettings = people ? projectAuthSettings(givenAuth, { stateDir, mark: projectMark(root) }) : undefined;
  if (givenAuth && !people) {
    advice.authUnused();
  }

  // The space under maintenance while the project says so — refused at start where it cannot be (`maintenance.ts`).
  const maintenance = projectMaintenance(
    spaceMaintenance,
    held ? (held.documents ? { schema: held.documents.schema } : undefined) : 'cloud'
  );
  if (maintenance && speaks) {
    console.warn(
      `[maintenance] the space is under maintenance (spaceMaintenance in src/config/serverOptions.ts): every page its maintenance page, nothing of it run.`
    );
  }

  const jsonAdapters = held
    ? createJsonAdapters({
        offlineData: () => held.documents ?? NOTHING_AUTHORED,
        deployment: { spaceId: SPACE_ID, environment, revision: 0, pluginNames: plugins.names }
      })
    : undefined;
  const adapters = jsonAdapters
    ? tenants
      ? {
          ...jsonAdapters,
          space: {
            ...jsonAdapters.space,
            resolve: createSpaceAdapters({
              // The tenant a host names: a sub-domain of this machine or of PUBLIC_URL's, or a tenant's own domain.
              resolvers: [
                req =>
                  projectResolution({
                    hostname: req.hostname,
                    publicUrl: process.env.PUBLIC_URL,
                    pluginNames: plugins.names,
                    environment,
                    ...(tenants.directory.findByDomain
                      ? {
                          findByDomain: (host: string) =>
                            tenants.directory.findByDomain?.(SPACE_ID, host, environment) ?? Promise.resolve(undefined)
                        }
                      : {})
                  })
              ]
            }).resolve
          }
        }
      : jsonAdapters
    : cloudAdapters(plugins.names);
  const functionsDir = path.join(root, FUNCTIONS_DIR);
  const functions = existsSync(functionsDir) ? await loadFunctions(functionsDir) : [];
  const callbackOrigin =
    serverOptions.functions?.oauth?.callbackOrigin ?? oauthCallbackOrigin(process.env.PUBLIC_URL, localUrl, developing);

  // The space's runtime, run here: its tasks join the functions, and its endpoints answer before anything else. Its
  // variables are this process's environment. One that came across built only runs as it was built.
  const runtimeBundle = path.join(root, RUNTIME_BUNDLE);
  const spaceRuntime =
    (await loadRuntimeModule(projectModule(root, RUNTIME_ENTRY, process.argv[1]))) ??
    (existsSync(runtimeBundle)
      ? await loadRuntime(readFileSync(runtimeBundle), path.join(root, PROJECT_TMP, 'runtime'))
      : undefined);
  const runtime = spaceRuntime && (await serveRuntime(spaceRuntime, { env: process.env, publicUrl }));

  // What the actions and functions keep, in one file this process holds — a second server of the project is refused,
  // naming this one, rather than both writing over each other's changes. A worker reaches it through the primary.
  // How to stop it is in the name: a run's agent started its own beside the one a page check kept, and stopped short.
  const holder = `the server of "${name}", on port ${String(port)} (plitzi server stop --port ${String(port)} stops it)`;
  // Only what the project names no store for: a project with a sqlite `kv` still held `state/kv.json`, and a second
  // server in its folder was refused for a file neither used.
  // A project that names its Redis keeps the kv there (the engine's own choice, `redis`): every server of the fleet
  // reads one store, and none holds a file the others would be refused for.
  let keptKv: FileKv | undefined;
  const kv =
    serverOptions.action?.kv ??
    (serverOptions.redis
      ? undefined
      : fleetKv(() => {
          keptKv = createFileKv({ file: path.join(stateDir, path.basename(KV_FILE)), owner: holder, serves: localUrl });

          return keptKv;
        }));
  // What `ctx.later`, the schedules and the functions' jobs wait in, beside the `kv` and held the same way: a job due
  // while the server was down runs once it is back (`state/jobs.json`; the visual suite's in its own state). A
  // deployment that keeps it elsewhere says so (`action.jobs.queue`: `createSqliteJobQueue`, a database's).
  let keptJobs: FileJobQueue | undefined;
  const jobsConfig = serverOptions.action?.jobs;
  const jobs =
    jobsConfig === false
      ? false
      : {
          ...jobsConfig,
          queue:
            jobsConfig?.queue ??
            fleetJobQueue(() => {
              keptJobs = createFileJobQueue({
                file: path.join(stateDir, path.basename(JOBS_FILE)),
                owner: holder,
                serves: localUrl
              });

              return keptJobs;
            })
        };

  // `name` is what `/health` answers with, and `tmp/dev-server.json` records: how a tool knows it reached THIS project —
  // and `instance`, which copy of it: a run's copies share the name, and one on a port another copy holds reached that.
  const verbose = process.argv.includes('--verbose');
  if (screen) {
    onAdvice(list => screen.show(ADVICE_PART, adviceLines(list)));
  }

  const server = createPlatform(
    {
      // What went wrong and nothing else: `npm start -- --verbose` adds a line for every request.
      logLevel: verbose ? 'info' : 'warn',
      // A deployment's lines are matched across instances by their trace; one person's terminal is read by the clock.
      logger: developing ? projectLogger({ verbose, adviceShown: screen !== undefined }) : consoleLogger,
      ...serverOptions,
      ...(tls ? { tls } : {}),
      port,
      devMode: serverOptions.devMode ?? developing,
      livePages: serverOptions.livePages ?? serverOptions.devMode ?? developing,
      // `version`, the packages this process runs: `plitzi upgrade` and `doctor` set it beside the ones installed since,
      // and say to restart one that kept the old in memory.
      // `advice`, what it says is worth changing: `plitzi doctor` reads it here, and only while developing.
      health: {
        name,
        version: ownVersion(),
        instance: projectMark(root),
        check: () => ({
          ...spaceFailure.health(),
          ...(developing ? { advice: readAdvice().slice(0, ADVICE_SAID) } : {})
        })
      },
      ...(authSettings ? { auth: authSettings } : {}),
      adapters: {
        ...adapters,
        space: maintainedSpace(
          { ...adapters.space, ...(actions ? projectRuns(actions, connectors, credentialsFromEnv()) : {}) },
          maintenance
        ),
        ...(people ? { users: people } : {}),
        ...(tenants ? { tenants } : {})
      },
      plugins: { sources: plugins.sources },
      publicDir: path.join(root, PUBLIC_DIR),
      dataDir: path.join(root, DATA_DIR),
      functions: {
        // The space's code, then the deployment's own adapters (`serverOptions.functions.native`).
        native: [...functions, ...(runtime?.native ?? []), ...(serverOptions.functions?.native ?? [])],
        // The space's own functions, run here natively: what a sandbox would stop is said as it happens.
        measureNative: true,
        plugins: plugins.functions,
        oauth: callbackOrigin === undefined ? {} : { callbackOrigin }
      },
      // What `ctx.sign` and `ctx.verify` sign with: `PLITZI_SIGNING_SECRET`. What the actions and functions keep in
      // `kv` outlives a restart; a deployment with several processes names its own store (`action.kv`).
      action: {
        signingSecret: process.env.PLITZI_SIGNING_SECRET,
        ...(kv ? { kv } : {}),
        ...serverOptions.action,
        jobs
      }
    },
    // The runtime's endpoints where the platform forwards a space's: after the auth chain and the cross-site guard.
    {
      // A run's preview: its snapshot for the page's dev tools, and what its person reports from the page.
      preAuth: [
        spaceFailure.stage,
        ...(developing && process.env[RUN_STATUS_ENV] ? [runStatusStage(process.env[RUN_STATUS_ENV])] : []),
        ...(developing && process.env[RUN_REPORTS_ENV] ? [runReportStage(process.env[RUN_REPORTS_ENV])] : [])
      ],
      data: runtime ? [runtime.stage] : []
    }
  );

  const signsIn = [...functions, ...(runtime?.native ?? [])].some(
    definition => Object.keys(definition.oauth ?? {}).length > 0
  );

  // Said once the port answers: a tool that waits for the banner — or reads `tmp/dev-server.json` — asks right away.
  await server.listen(port, host);
  reserved?.release();
  if (speaks) {
    mkdirSync(path.join(root, PROJECT_TMP), { recursive: true });
    // The visual suite's own server records itself apart (`SERVER_RECORD_ENV`): the record a person's server wrote stays.
    const record = process.env[SERVER_RECORD_ENV] || DEV_SERVER_FILE;
    mkdirSync(path.dirname(path.join(root, record)), { recursive: true });
    writeFileSync(
      path.join(root, record),
      `${JSON.stringify({ name, port, url: localUrl, network, publicUrl }, null, 2)}\n`
    );
    const banner = startupBanner({
      version: ownVersion(),
      space: name,
      source: held ? 'local · src/space' : cloudSource(),
      mode: `${developing ? 'development' : 'production'}${held ? ` · served as ${environmentText(environment)}` : ''}`,
      local: localUrl,
      network,
      host,
      // Open past this machine — a tablet on the same Wi-Fi: where to point it, and that anyone on that network can too.
      ...(developing && held && environment !== 'main'
        ? {
            modeHint: `its pages are kept (cache.ttlMs), and its kv, jobs and tenants are ${environment}'s, apart from development's`
          }
        : {}),
      ...(signsIn ? { oauth: oauthFacts(callbackOrigin, { localUrl, network }) } : {}),
      ...(developing && LOOPBACK.has(host)
        ? {
            networkHint:
              'only this machine opens it: HOST=0.0.0.0 in .env opens it to your network (a phone on the Wi-Fi)'
          }
        : {}),
      readyMs: process.uptime() * 1000
    });
    console.log(banner.join('\n'));
  }
  // Pages another replica kept of the build before, in a store they share, are not this build's.
  if (held && environment !== 'main' && speaks && (serverOptions.redis || serverOptions.cache?.store)) {
    server.cache.invalidate({ spaceId: SPACE_ID, environment });
  }

  if (speaks && onListening) {
    void Promise.resolve()
      .then(() => onListening({ url: localUrl, server }))
      .catch((error: unknown) => {
        console.error(
          `onListening (src/config/serverOptions.ts) failed, and the server goes on serving: ${error instanceof Error ? error.message : String(error)}`
        );
      });
  }
  if (reached.unnamed.length > 0) {
    advice.unnamedByCertificate(reached.unnamed);
  }

  if (speaks) {
    advice.say();
  }

  const watching = developing
    ? [
        ...(held
          ? [
              watchSpace(
                root,
                authored => {
                  held.documents = authored;
                  spaceFailure.clear();
                  // The open pages swap the new space where they stand, their state kept; one that cannot loads again.
                  server.updatePages(authored);
                },
                // A space that never authored keeps its error page; one that did keeps being served, `/health` saying why.
                why => {
                  if (held.documents) {
                    spaceFailure.stale(why);
                  } else {
                    spaceFailure.fail(why);
                  }
                },
                screen
              )
            ]
          : []),
        watchProjectPlugins(root, server, plugins, screen),
        // Said only by the process that speaks: a fleet's workers would each say it again.
        ...(speaks ? [watchAgentRuns(root)] : []),
        // `plitzi functions later`: what waits to run later, and one started now, through the queue this server holds.
        ...(speaks && jobs !== false ? [watchLaterAsks(root, () => jobs.queue, SPACE_ID)] : [])
      ]
    : [];
  const close = async (): Promise<void> => {
    watching.forEach(stop => stop());
    await server.close();
    await runtime?.close();
    await keptKv?.close();
    await keptJobs?.close();
    screen?.close();
  };
  // A deploy, a restart or ^C closes the server instead of dropping it: requests in flight are answered, and the jobs
  // it runs finish first. A second ^C exits at once.
  const stopListening = closeOnSignals({ close });

  return {
    server,
    url: localUrl,
    close: async () => {
      stopListening();
      await close();
    }
  };
};

/**
 * The server of a project `@plitzi/cli` writes — its `src/main.ts` hands it the space, its actions and its options,
 * and everything else comes from where the project keeps it. The project is the working directory, where its scripts
 * start it (`projectRoot`: refused, saying what is missing, anywhere else), laid out where the server reads each part
 * (`assertProjectLayout`: refused with every error at once; its warnings said while developing), and only then is its
 * space authored. A refusal of any of the three is printed as it is — the message is the whole report, every problem
 * and its fix, and a stack would only point inside the SDK — and the process exits with 1. What it serves:
 *
 * - the port: `PORT`, or 8080 — the next free one from there while developing; `HOST`, loopback by default; HTTPS
 *   with `TLS_CERT` and `TLS_KEY` (`plitzi cert`), unless the project's options give `tls` themselves;
 * - its plugins: every folder of `src/plugins` built from its source and server-rendered, every one of `vendor/plugins`
 *   as it was built, each with its server half;
 * - its code: `src/functions/`, and the space's runtime (`src/runtime/` — compiled under `dist/` when the server runs
 *   compiled, `projectModule` — or `vendor/runtime.bundle`) in this process;
 * - `public/` served as it is, `src/data/` read and never served, `kv` kept in `state/kv.json`;
 * - `/health` answering with the space's permanent URL (or the cloud project's name), and the port it took written to
 *   `tmp/dev-server.json` for `check`, `shot` and `visual` to find;
 * - a signal closes it, finishing what runs.
 *
 * While developing (`NODE_ENV` other than `production`), a save to the space is authored again by the project's
 * `.plitzi/author.ts`, in a process of its own, which hands the documents back over IPC: the server swaps them in memory
 * and every open page loads again. A plugin folder added is registered, one removed turned off, and a plugin's
 * `functions/` loaded again; a folder it cannot build is said in the terminal, and the server goes on.
 */
export const serveProject = async (options: ServeProjectOptions): Promise<ServedProject> => {
  try {
    return await startProject(options);
  } catch (error) {
    if (!isStartupReport(error)) {
      throw error;
    }

    console.error(alreadyServed(error) ?? error.message);
    process.exitCode = 1;
    process.exit(1);
  }
};
