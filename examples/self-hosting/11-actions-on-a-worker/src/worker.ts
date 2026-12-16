import { createActionsModule, createRejectLogger, createRunLogger } from '@plitzi/sdk-actions';
import { createRemoteRunner, functionsInHand, readFunctionsDir } from '@plitzi/sdk-actions/functions';
import { createWorker } from '@plitzi/sdk-actions/worker';
import { closeOnSignals } from '@plitzi/sdk-kernel/http';
import { consoleLogger } from '@plitzi/sdk-kernel/log';

import { space } from './actions.ts';
import { actionsOrigin, addresses, RUNNER_SECRET } from './addresses.ts';

/**
 * The worker: the actions engine as a server of its own, on `@plitzi/sdk-kernel` — no page, no render. It reads the
 * same space the page server does (which space a host is, its documents) and holds what a run needs: the actions'
 * documents, the space's kv, and the runner its own code runs on. It keeps nothing between requests: replicas of it,
 * sharing a Redis, a job queue and the runners, scale it (sdk-server's README, § Several workers and runners).
 *
 * On an origin of its own it is told so (`action.origin`) and which pages call it (`pageOrigins`): it answers them with
 * CORS and credentials, and refuses every other site's write. It refuses to start with the first and not the second.
 */
/** Where the space's own code runs: the runner service, one WebSocket per invocation. */
const runner = createRemoteRunner({ url: addresses.runner.url, secret: RUNNER_SECRET });

/**
 * What the worker reads of the space (`adapters.space`): which one a request is (here, the only one), its documents
 * and its actions. Plain functions, not `@plitzi/sdk-server`'s adapters — the worker installs and loads nothing of the
 * page server.
 */
const reads = {
  resolve: () => Promise.resolve({ spaceId: 1, environment: 'main' as const, revision: 0 }),
  // Read when a run asks for the space's documents, never at start.
  document: async () => (await import('./space.ts')).offlineData,
  ...space
};

/**
 * The space's functions (`src/functions`) as a deployment stores them: built, read by the runner and checked —
 * `prepareFunctions`, the one way they are made. A real deployment does it when they are saved and keeps the result;
 * this one, once, as it starts.
 */
const prepared = await createActionsModule({ adapters: { space: reads }, functions: { runner } }).prepareFunctions(
  await readFunctionsDir(new URL('./functions', import.meta.url))
);
if (!prepared.ok) {
  // Their own problems, said one by one — or the runner that checks them not there to ask.
  throw new Error(
    'problems' in prepared
      ? `The space's functions do not check out: ${prepared.problems.map(each => each.message).join('; ')}`
      : `The space's functions could not be checked — ${prepared.unavailable.reason}: ${prepared.unavailable.detail}`
  );
}

const functions = functionsInHand(prepared.functions);
const adapters = { space: { ...reads, functions: () => Promise.resolve(functions) } };

const worker = createWorker({
  port: addresses.worker.port,
  logger: consoleLogger,
  adapters,
  action: {
    ...(actionsOrigin ? { origin: actionsOrigin, pageOrigins: [addresses.pages.url] } : {}),
    // Nothing here runs on a clock.
    jobs: false,
    onRun: createRunLogger(consoleLogger),
    onReject: createRejectLogger(consoleLogger)
  },
  // Every process that runs the space's actions is given the runner: without it, a run that uses the space's code is
  // refused, saying so.
  functions: { runner }
});

await worker.listen(addresses.worker.port, addresses.host);
closeOnSignals(worker);
// Started by `main.ts`, the part in front waits for this one.
process.send?.('listening');

console.log(`[worker] on ${addresses.worker.url} — /_action and /fn, and nothing else`);
