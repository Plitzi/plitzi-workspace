import { MOVED_BASE_OPTIONS, refuseMovedOptions, tenantPathStage, withSpaceReads } from '@plitzi/sdk-kernel/deployment';
import {
  createHttpServer,
  createMiddlewaresStage,
  crossSiteWritesStage,
  healthStage,
  makeHandler
} from '@plitzi/sdk-kernel/http';
import { configureServerLog, defaultLogLevel } from '@plitzi/sdk-kernel/log';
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
 * A worker's configuration: the engine's (`action`, `functions`, `realtime`), the server's (port, TLS, `workers`,
 * `health`, the log), what it reads from outside (`adapters`: the space — which deployment a host is, its documents, its
 * actions, connectors and credentials — its people and its tenants), and who a request is (`identity`).
 */
export type WorkerConfig = Omit<EngineServerConfig, 'adapters'> & {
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
 * The actions engine as a server of its own (docs/en/server-packages.md, D8): `/_action` and its webhooks, `/fn/` routes, `/_realtime` and
 * the job queue — `/_realtime` not where page servers beside it serve it (`realtime.serve: false`: it publishes only), on `@plitzi/sdk-kernel` alone — nothing of pages, RSC or signing in. It resolves the host's
 * deployment and who is calling with the same adapters a page server is given, so a gateway may send those paths of a
 * space's host here, beside the page servers or on another machine.
 *
 * Refused when there is nothing to run: a worker with no actions or connectors (`adapters.space`) nor realtime would answer 404 to
 * every call with nothing said. Refused too on another origin (`action.origin`) with no `action.pageOrigins`, whose
 * pages its CORS answers with credentials and its cross-site check takes as its own.
 */
export const createWorker = ({ identity, render, forward, ...config }: WorkerConfig): HttpServer => {
  refuseMovedOptions(config, MOVED_BASE_OPTIONS, 'createWorker');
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

  const pageOrigins = config.action?.origin ? (config.action.pageOrigins ?? []) : [];
  const served: WorkerConfig = {
    ...config,
    // The space as a page server reads it (`withSpaceReads`): documents held by version, reads at a concrete revision.
    adapters: {
      ...config.adapters,
      space: withSpaceReads(config.adapters.space),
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
        '`space.connector`, `functions` or `realtime` as the deployment has them)'
    );
  }

  const stages: Stage<DeployedContext>[] = [
    healthStage,
    statsStage,
    // A tenant named by its path (`/acme/_action`) is taken off the request before any route of the engine reads it.
    tenantPathStage,
    // A page server's server elements: the space and the visitor are said in the ask, so before the deployment's stage.
    ...(render && engine.resolveElement ? [createRenderStage(engine.resolveElement, render.secret)] : []),
    // The pages that call the actions from another origin (`action.origin`), answered with their own and credentials.
    ...(pageOrigins.length > 0 ? [createActionCorsStage(pageOrigins)] : []),
    // A write another site caused stops here, whoever is signed in.
    crossSiteWritesStage,
    // Which deployment the host is, its basic auth, and who is calling — what the engine's stages read off the request.
    createMiddlewaresStage(),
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
