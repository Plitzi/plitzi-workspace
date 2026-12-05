import { withSpaceReads } from '@plitzi/sdk-kernel/deployment';

import { actionOriginProblem, publishedActionEndpoint } from './origin';
import { createRealtimeStage } from './stages/realtime';
import { underTenantPath } from './tenantPath';
import { realtimeModuleFor } from '../realtime';
import { createRemoteRenderResolver } from '../render/remote';

import type { RealtimeHost } from '../realtime';
import type { RemoteRenderOptions } from '../render/remote';
import type { EngineConfig } from '../types';
import type { PageEngine } from '@plitzi/sdk-kernel/engine';

/**
 * What a page server is handed when its actions run on a worker (`createWorker`): where its pages call them — the
 * gateway sends those paths to the worker — and the channels, which it serves itself: the worker publishes on them
 * through the Redis they share. Give it the `action` the worker has, for the same paths (and, when the worker is on
 * another origin, its `action.origin`: the pages are told the address there); and, for the channels, the space it reads
 * (`adapters.space`) and the deployment's `redis` — or `realtime: false`. A job's progress is watched through the
 * worker's queue, `action.jobs.queue`.
 *
 * With `render` its server elements that name an action or a connector are asked of the worker too (`/_render`, behind
 * the worker's `render.secret`): this server then runs no action at all. Without it, a page that renders one shows it
 * in its error state, said as an element no engine here resolves.
 */
export const engineOnWorker = ({
  action,
  realtime,
  render,
  adapters,
  redis
}: Pick<EngineConfig, 'action' | 'realtime' | 'redis'> & {
  render?: RemoteRenderOptions;
  /** The space as this page server reads it: which channels it declares. Needed unless `realtime: false`. */
  adapters?: RealtimeHost['adapters'];
} = {}): PageEngine => {
  const problem = actionOriginProblem(action, 'pages');
  if (problem) {
    throw new Error(problem);
  }

  if (realtime !== false && !adapters?.space?.document) {
    throw new Error(
      "engineOnWorker serves the pages their channels — the worker only publishes on them: give it `adapters.space` (the page server's) and the deployment's `redis`, or `realtime: false`"
    );
  }

  const channels =
    realtime === false || !adapters?.space
      ? undefined
      : realtimeModuleFor({
          adapters: { space: withSpaceReads(adapters.space) },
          ...(realtime ? { realtime } : {}),
          ...(redis ? { redis } : {}),
          ...(action ? { action } : {})
        });
  // `$job:<id>`: who started a job and who its `watch` lets in, read off the queue the worker runs it from.
  const queue = action?.jobs ? action.jobs.queue : undefined;
  if (channels && queue) {
    channels.watchJobs((spaceId, jobId) => queue.getJob([spaceId], jobId));
  }

  return {
    endpoints: channels ? [createRealtimeStage(channels)] : [],
    routes: [],
    ...(channels ? { upgrades: (path: string) => path === channels.path || underTenantPath(path, channels.path) } : {}),
    ...(render ? { resolveElement: createRemoteRenderResolver(render) } : {}),
    published: {
      actionPath: publishedActionEndpoint(action),
      ...(channels ? { realtimePath: channels.path, realtimeTransport: channels.transport } : {})
    },
    ...(channels ? { closing: () => channels.close() } : {})
  };
};
