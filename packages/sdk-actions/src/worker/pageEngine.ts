import { refuseLooseEngineConfig, withSpaceReads } from '@plitzi/sdk-kernel/deployment';
import { runsFleetJobs } from '@plitzi/sdk-kernel/http';
import { privateOriginsOf } from '@plitzi/sdk-kernel/outbound';

import { ACTIONS_FLEET_STORES } from '../engine/fleet';
import { actionsModuleFor } from '../engine/moduleFor';
import { realtimeModuleFor } from '../realtime';
import { actionOriginProblem, publishedActionEndpoint } from './origin';
import { createActionStage } from './stages/action';
import { createFunctionRoutesStage } from './stages/functionRoutes';
import { createQueuedCallsStage } from './stages/queuedCalls';
import { createRealtimeStage } from './stages/realtime';
import { underTenantPath } from './tenantPath';
import { createConnectorResolver } from '../connectors/connectors';
import { actionLookupsOf, connectorLookupsOf } from '../engine/configSeam';
import { redisRenderStoreOf } from '../engine/redisStores';
import { createActionResolver } from '../engine/runtime/renderResolver';
import { isFunctionsDefinition } from '../functions/load';

import type { EngineServerConfig } from '../types';
import type { PageEngine, RscElementResolver, SpaceDataChange } from '@plitzi/sdk-kernel/engine';

/**
 * The actions engine as a page server is handed it (docs/en/server-packages.md, D11): the actions module, the realtime channels and the
 * connectors' writes, each built once from the engine's own configuration — `action`, `functions`, `connectors`,
 * `realtime` — and nothing of the page server's. Undefined when there is nothing of the engine to run.
 *
 * Its stages close over what it built, so they read nothing of the server they are mounted in: the same ones answer in
 * a page server and in a worker.
 */

export const createPageEngine = (declared: EngineServerConfig): PageEngine | undefined => {
  refuseLooseEngineConfig(declared, 'The actions engine');
  /** Who hears of the space's data written by a run (`dataChanged`): the server this engine is mounted in. */
  const dataListeners = new Set<(change: SpaceDataChange) => void>();
  const ownOnDataChanged = declared.action?.onDataChanged;
  // The space as the page server beside it reads it (`withSpaceReads`): documents held by version, reads at a revision.
  const config: EngineServerConfig = {
    ...declared,
    adapters: { ...declared.adapters, space: withSpaceReads(declared.adapters.space) },
    action: {
      ...declared.action,
      onDataChanged: change => {
        ownOnDataChanged?.(change);
        dataListeners.forEach(listener => {
          listener(change);
        });
      }
    }
  };
  const problem = actionOriginProblem(config.action, 'pages');
  if (problem) {
    throw new Error(problem);
  }

  const actions = actionsModuleFor(config);
  const realtime = realtimeModuleFor(config);
  // What pages connect to: none on a worker, which only publishes (`asWorker`) — the page servers serve.
  const served = config.asWorker ? undefined : realtime;
  /** The job worker's stop, once: begun when the server is told to stop, awaited before its sockets close. */
  let jobsStopped: Promise<void> | undefined;
  const connectors = connectorLookupsOf(config.adapters.space);
  if (!actions && !served && !connectors) {
    return undefined;
  }

  const resolveConnector = connectors
    ? createConnectorResolver(connectors, { privateOrigins: privateOriginsOf(config.outbound?.privateOrigins) })
    : undefined;
  const lookups = actionLookupsOf(config.adapters.space);
  // The reused answers (`cacheSeconds`) every replica's, in the deployment's Redis when it has one.
  const resolveAction =
    actions && lookups
      ? createActionResolver(lookups, actions, config.redis ? { store: redisRenderStoreOf(config.redis) } : {})
      : undefined;
  // An element names ONE producer: a connector stays the default, an action the read a manifest cannot express.
  const resolveElement: RscElementResolver = context => {
    const attributes = context.element.attributes as { connector?: string; action?: string };
    if (attributes.connector) {
      return resolveConnector ? resolveConnector(context) : Promise.resolve(undefined);
    }

    return attributes.action && resolveAction ? resolveAction(context) : Promise.resolve(undefined);
  };

  return {
    endpoints: [
      ...(actions || connectors ? [createActionStage(config, actions)] : []),
      // Where a page keeps a call no worker answered: served wherever pages are, the moment workers are not — so never
      // on a worker, which no page reaches for it.
      ...(actions?.jobs && !config.asWorker ? [createQueuedCallsStage(config, actions)] : []),
      ...(served ? [createRealtimeStage(served)] : [])
    ],
    routes: actions ? [createFunctionRoutesStage(actions)] : [],
    // Its own path, or under a tenant's (`/acme/_realtime`): the tenant's path is taken off before the stage reads it.
    ...(served ? { upgrades: (path: string) => path === served.path || underTenantPath(path, served.path) } : {}),
    resolveElement,
    ...(lookups?.getData ? { data: lookups.getData } : {}),
    published: {
      ...(actions || connectors ? { actionPath: publishedActionEndpoint(config.action) } : {}),
      ...(served ? { realtimePath: served.path, realtimeTransport: served.transport } : {})
    },
    // With workers, only the one that carries the fleet's jobs starts them.
    listening: () => {
      if (runsFleetJobs()) {
        actions?.jobs?.start();
      }
    },
    // An open socket or stream never ends on its own, and would hold the shutdown until the grace cut it.
    closing: () => realtime?.close(),
    // Told to stop, it claims no job more — what is queued meanwhile goes to the replicas that stay — and finishes
    // the ones it runs, rather than abandoning them: what is still pending stays in the shared queue.
    stopping: () => {
      jobsStopped ??= actions?.jobs?.stop();
    },
    destroy: async () => {
      await (jobsStopped ??= actions?.jobs?.stop());
    },
    fleetStores: ACTIONS_FLEET_STORES,
    dataChanged: listener => {
      dataListeners.add(listener);
    },
    setPluginFunctions: (plugin, definition) => {
      if (!actions) {
        throw new Error(
          `[SSR] This server runs no actions (\`adapters.space.actions\`), so no plugin's functions: "${plugin}"`
        );
      }

      if (definition !== undefined && !isFunctionsDefinition(definition)) {
        throw new Error(`[SSR] The functions of plugin "${plugin}" are not a definition: defineFunctions({ … })`);
      }

      actions.setPluginFunctions(plugin, definition);
    }
  };
};
