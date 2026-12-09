import { MOVED_BASE_OPTIONS, refuseMovedOptions, tenantPathStage, withSpaceReads } from '@plitzi/sdk-kernel/deployment';
import { gatherDataChanges, pageCacheBusOf, SPACE_DATA_TOPIC } from '@plitzi/sdk-kernel/engine';
import {
  createHttpServer,
  createMiddlewaresStage,
  crossSiteWritesStage,
  renderGrantCorsStage,
  renderGrantPreflightStage,
  healthStage,
  makeHandler
} from '@plitzi/sdk-kernel/http';
import { configureServerLog, defaultLogLevel, serverLog } from '@plitzi/sdk-kernel/log';
import { createMaintenanceStage, createSpaceMaintenanceStage } from '@plitzi/sdk-kernel/maintenance';
import { statsStage } from '@plitzi/sdk-kernel/stats';

import { actionOriginProblem } from './origin';
import { createPageEngine } from './pageEngine';
import { createActionCorsStage } from './stages/cors';
import { createForwardStage } from './stages/forward';
import { createRenderStage } from './stages/render';

import type { EngineAdapters, EngineServerConfig } from '../types';
import type { DeployedContext } from '@plitzi/sdk-kernel/deployment';
import type { BuildContext, HttpServer, Stage } from '@plitzi/sdk-kernel/http';
import type { RequestIdentity } from '@plitzi/sdk-kernel/identity';
import type { SSRPageAdapters } from '@plitzi/sdk-kernel/types';

/**
 * A worker's configuration: the engine's (`action`, `functions`), the server's (port, TLS, `workers`, `redis`,
 * `health`, the log), what it reads from outside (`adapters`: the space — which deployment a host is, its documents, its
 * actions, connectors and credentials — its people and its tenants), and who a request is (`identity`).
 */
/**
 * No `realtime`: the page servers serve the channels. A worker publishes on them — what its runs and jobs say, the
 * grants they make, the presence they read — through its `redis`, shared with the page servers.
 */
export type WorkerConfig = Omit<EngineServerConfig, 'adapters' | 'realtime' | 'asWorker'> & {
  // The page servers' own adapters: the space, a space's people another of its functions reads, its tenants' store.
  adapters: Omit<SSRPageAdapters, 'identity'> & EngineAdapters;
  /** Who a request is, as the page servers answer it (`createAuth({ users, ... }).ssrIdentityAdapters`). Absent, every call is a guest's. */
  identity?: RequestIdentity;
  /**
   * The page servers' server elements resolved here (`POST /_render`), for page servers handed
   * `engineOnWorker({ render })`: `secret` is what they send, 32 characters or more. Keep the path off the public network
   * too — a gateway sends a browser nothing there — but the secret does not depend on that.
   */
  render?: { secret: string };
  /**
   * Where a space's requests are served when not here: the origin of the worker kept for it, or nothing when this one
   * serves it. Asked once the host's space is known; what it answers gets the request as it came (`createForwardStage`).
   */
  forward?: (spaceId: number) => string | undefined;
};

/** What no stage of a worker answers: its paths are the engine's, and nothing else is served here. */
const notFoundStage: Stage<DeployedContext> = ({ res }) => {
  res.setStatus(404);
  res.send('');

  return true;
};

/**
 * The actions engine as a server of its own (docs/en/server-packages.md, D8): `/_action` and its webhooks, `/fn/` routes and
 * the job queue — and what they say on a channel, published through its `redis` for the page servers to pass on: it
 * serves no page its channels, on `@plitzi/sdk-kernel` alone — nothing of pages, RSC or signing in. It resolves the host's
 * deployment and who is calling with the same adapters a page server is given, so a gateway may send those paths of a
 * space's host here, beside the page servers or on another machine.
 *
 * Refused when there is nothing to run: a worker with no actions or connectors (`adapters.space`) nor realtime would answer 404 to
 * every call with nothing said. Refused too on another origin (`action.origin`) with no `action.pageOrigins`, whose
 * pages its CORS answers with credentials and its cross-site check takes as its own.
 */
/** What a worker is not given, and where it is now: the channels are the page servers'. */
const NOT_A_WORKERS = {
  realtime:
    "the page servers' (`createServer`, `createPlatform`, `engineOnWorker`): a worker serves no page its channels, and publishes what it runs through its `redis`"
};

export const createWorker = ({ identity, render, forward, ...config }: WorkerConfig): HttpServer => {
  refuseMovedOptions(config, { ...MOVED_BASE_OPTIONS, ...NOT_A_WORKERS }, 'createWorker');
  const problem = actionOriginProblem(config.action, 'worker');
  if (problem) {
    throw new Error(`createWorker: ${problem}`);
  }

  if (render && render.secret.length < 32) {
    throw new Error(
      'createWorker: `render.secret` must be at least 32 characters — whoever holds it renders as anyone'
    );
  }

  // What the worker says — its runs, the engine's own messages — held to its own threshold, as a page server's are.
  configureServerLog({
    level: config.logLevel ?? defaultLogLevel(config.devMode),
    ...(config.logger ? { logger: config.logger } : {}),
    ...(config.slowRunMs === undefined ? {} : { slowRunMs: config.slowRunMs })
  });

  // Said once, at start: with no shared Redis what it publishes stays in its own fleet, where a page server may not be.
  if (!config.redis) {
    serverLog.warn(
      'Actions',
      "This worker has no `redis`: what its runs publish on a channel (`ctx.publish`, a job's progress) reaches only page servers of its own fleet, on this machine, and what they write of a space's data drops none of its pages. Give it the page servers' `redis`."
    );
  }

  const pageOrigins = config.action?.origin ? (config.action.pageOrigins ?? []) : [];
  const served: EngineServerConfig = {
    ...config,
    asWorker: true,
    // The space as a page server reads it (`withSpaceReads`): documents held by version, reads at a concrete revision.
    adapters: {
      ...config.adapters,
      space: withSpaceReads(config.adapters.space, { redis: config.redis }),
      ...(identity ? { identity } : {}),
      // An owner a task made here holds it in the sessions the page servers read, as theirs would.
      ...(identity?.accountChanged && !config.adapters.users?.accountChanged
        ? { users: { ...config.adapters.users, accountChanged: identity.accountChanged } }
        : {})
    },
    ...(pageOrigins.length > 0
      ? {
          security: {
            ...config.security,
            crossSiteWrites: {
              ...config.security?.crossSiteWrites,
              origins: [...(config.security?.crossSiteWrites?.origins ?? []), ...pageOrigins]
            }
          }
        }
      : {})
  };
  const engine = createPageEngine(served);
  if (!engine) {
    throw new Error(
      'createWorker runs the actions engine, and was given none of it: give `adapters.space.actions` (and ' +
        '`space.connector` or `functions` as the deployment has them)'
    );
  }

  // What its runs write of a space's data, said to the page servers, which drop what they keep of it — the pages are
  // theirs: with no `redis` they keep them until their TTL (said above).
  if (config.redis) {
    const bus = pageCacheBusOf(config.redis);
    engine.dataChanged?.(
      gatherDataChanges(change => {
        bus.publish(SPACE_DATA_TOPIC, JSON.stringify(change)).catch((error: unknown) => {
          serverLog.warn(
            'Actions',
            `Space ${String(change.spaceId)}'s data changed and the page servers were not told: its pages keep what they drew until their TTL`,
            error
          );
        });
      })
    );
  }

  const stages: Stage<DeployedContext>[] = [
    healthStage,
    statsStage,
    // Under maintenance, a call is answered 503 in words a page shows — the operator's token passing.
    createMaintenanceStage({ json: true }),
    // A tenant named by its path (`/acme/_action`) is taken off the request before any route of the engine reads it.
    tenantPathStage,
    // A page server's server elements: the space and the visitor are said in the ask, so before the deployment's stage.
    ...(render && engine.resolveElement ? [createRenderStage(engine.resolveElement, render.secret)] : []),
    // A page of another origin asking to call with its space's key: its preflight carries nothing to check.
    renderGrantPreflightStage,
    // The pages that call the actions from another origin (`action.origin`), answered with their own and credentials.
    ...(pageOrigins.length > 0 ? [createActionCorsStage(pageOrigins)] : []),
    // A write another site caused stops here, whoever is signed in.
    crossSiteWritesStage,
    // Which deployment the host is, its basic auth, and who is calling — what the engine's stages read off the request.
    createMiddlewaresStage(),
    // Once the space is resolved: one its key chose answers the page that holds the key, whatever it is then asked.
    renderGrantCorsStage,
    // A space under maintenance runs nothing while it lasts: every call answered 503 in words, whoever makes it.
    createSpaceMaintenanceStage({ pages: false }),
    // A space kept on workers of its own goes to them, its space known now.
    ...(forward ? [createForwardStage(forward)] : []),
    ...engine.endpoints,
    ...engine.routes,
    notFoundStage
  ];
  const makeHandlerForPort = (port: number) => {
    const buildContext: BuildContext<DeployedContext> = (raw, rawRes, req, res) => ({
      raw,
      rawRes,
      req,
      res,
      config: served,
      port
    });

    return makeHandler('Worker', buildContext, stages, {
      compression: served.compression,
      ...(engine.upgrades ? { upgrades: engine.upgrades } : {})
    });
  };

  return createHttpServer(served, makeHandlerForPort, {
    label: 'Worker',
    ...(engine.listening ? { onListen: engine.listening } : {}),
    ...(engine.closing ? { onClosing: engine.closing } : {}),
    ...(engine.stopping ? { onStopping: engine.stopping } : {}),
    ...(engine.destroy ? { onDestroy: engine.destroy } : {}),
    ...(engine.fleetStores ? { fleetStores: engine.fleetStores } : {})
  });
};
