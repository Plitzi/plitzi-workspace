import { closeOnSignals } from '@plitzi/sdk-kernel/http';
import { startFunctionsRunnerService } from '@plitzi/sdk-runtime/runner';

import { addresses, RUNNER_SECRET } from './addresses.ts';

/**
 * The runner: the space's own code in V8 isolates, a service of its own that reaches nothing — no database, no key but
 * its secret. The worker hands it what a run asks for, one WebSocket per invocation, and answers what the code asks of
 * `ctx`. Its isolates need Node started without its snapshot (`--no-node-snapshot`), as `main.ts` and `start:runner`
 * start it. Several of them behind one address scale apart from the workers.
 */
const runner = await startFunctionsRunnerService({
  secret: RUNNER_SECRET,
  port: addresses.runner.port,
  host: addresses.host
});
closeOnSignals(runner);
// Started by `main.ts`, the worker waits for this one.
process.send?.('listening');

console.log(`[runner] on ${addresses.runner.url} — the space's own code, in isolates`);
