import { describe, expect, it } from 'vitest';

import { startFunctionsRunnerService } from '@plitzi/sdk-runtime/runner';

import { createRemoteRunner } from './remote';
import { invocation, LIMITS, SECRET } from '../tests/runnerFixtures';

import type { FunctionsRunnerService } from '@plitzi/sdk-runtime/runner';
import type { FunctionRunner } from '@plitzi/sdk-shared/functions';

// A runner runs what it may at once and turns the rest away: a full one costs an invocation nothing but a hop.
describe('placing an invocation on a runner with room', () => {
  const SLEEPY =
    'export default { tasks: [{ namespace: "probe", action: "run", run: (params) => new Promise(resolve => setTimeout(() => resolve(params.ms), params.ms)) }] };';
  const sleepFor = (ms: number) => ({ ...invocation, params: { ms } });
  const one = () => startFunctionsRunnerService({ secret: SECRET, port: 0, host: '127.0.0.1', concurrency: 1 });
  const urlOf = (runner: FunctionsRunnerService) => `ws://127.0.0.1:${String(runner.address().port)}`;
  const ask = (remote: FunctionRunner, ms: number, wallMs = 5000) =>
    remote.invoke({
      bundle: { id: 'sleepy', load: () => Promise.resolve(SLEEPY) },
      invocation: sleepFor(ms),
      limits: { ...LIMITS, wallMs },
      answer: () => Promise.resolve(null),
      signal: new AbortController().signal
    });

  it('takes an invocation a full runner turns away to one with room, at once', async () => {
    const [first, second] = await Promise.all([one(), one()]);
    const urls = [urlOf(first), urlOf(second)];
    let turn = 0;
    const remote = createRemoteRunner({ url: () => urls[turn++ % 2] ?? '', secret: SECRET });
    try {
      // Both warm, so a bundle's first compile is not what is timed.
      await Promise.all([ask(remote, 1), ask(remote, 1)]);
      const holding = ask(remote, 3000);
      await new Promise(resolve => setTimeout(resolve, 50));

      // Answered while the first runner is still held: taken by the other at once, never queued behind the first. By
      // which ends first, not by a time — 400 ms of hop was a crowded machine's, not a queue.
      const quick = ask(remote, 50);
      expect(await Promise.race([quick.then(() => 'the other runner'), holding.then(() => 'after the full one')])).toBe(
        'the other runner'
      );
      expect(await quick).toBe(50);
      expect(await holding).toBe(3000);
    } finally {
      await Promise.all([first.close(), second.close()]);
    }
  });

  it('waits while every runner is full, and its time starts once one takes it', async () => {
    const only = await one();
    const remote = createRemoteRunner({ url: urlOf(only), secret: SECRET, graceMs: 0 });
    try {
      await ask(remote, 1);
      const holding = ask(remote, 500);
      await new Promise(resolve => setTimeout(resolve, 50));

      // 300 ms of its own, after ~450 waiting for the runner: placed, not queued on it, it is not out of time.
      expect(await ask(remote, 100, 300)).toBe(100);
      expect(await holding).toBe(500);
    } finally {
      await only.close();
    }
  });
});
