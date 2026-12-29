import { describe, expect, it, vi } from 'vitest';

import { serverLog } from '@plitzi/sdk-kernel/log';
import { maintenanceNow, watchMaintenance } from '@plitzi/sdk-kernel/maintenance';
import { ActionRefusal } from '@plitzi/sdk-shared/functions';

import { keepCall, readKeptCall } from './calls';
import { SPACE_MAINTENANCE_RETRY_MS } from './notNow';
import { MIDNIGHT, jobInput, node, settle, world } from './tests/jobWorld';
import { ActionRunError } from '../runtime/errors';

import type { FunctionJobsService } from '../../functions/jobs';
import type { ActionEntry } from '@plitzi/sdk-shared';

const MIDNIGHT_ISO = new Date(MIDNIGHT).toISOString();

describe('createJobWorker', () => {
  it('runs a job and records the attempt that did it', async () => {
    const seen = vi.fn(() => ({ ok: true }));
    const test = world(seen);
    await test.job();

    expect(await test.worker().poll()).toBe(1);
    await settle();

    const job = await test.read();
    expect(seen).toHaveBeenCalledTimes(1);
    expect(job.status).toBe('succeeded');
    expect(job.runId).toBeTruthy();
    expect(job.history).toMatchObject([{ attempt: 1, status: 'succeeded' }]);
  });

  // A release changing the databases a job writes: nothing new is taken while it lasts, and what waits runs after.
  it('takes no job under maintenance, and takes it once maintenance is over', async () => {
    let on = true;
    const watch = watchMaintenance(
      {
        where: 'test',
        read: () => Promise.resolve(on ? { on: true, since: new Date().toISOString() } : { on: false }),
        write: () => Promise.resolve()
      },
      { everyMs: 10 }
    );
    try {
      await watch.ready;
      const seen = vi.fn(() => ({ ok: true }));
      const test = world(seen);
      await test.job();
      const worker = test.worker();

      expect(maintenanceNow().on).toBe(true);
      expect(await worker.poll()).toBe(0);
      expect((await test.read()).status).toBe('pending');

      on = false;
      await vi.waitFor(() => expect(maintenanceNow().on).toBe(false));

      expect(await worker.poll()).toBe(1);
    } finally {
      watch.stop();
    }
  });

  // One space's environment under maintenance — its owner's, not the deployment's: its jobs wait, the attempt
  // refunded and nothing run; the rest of the queue goes on.
  it('leaves a job of a space under maintenance waiting, unrun and its attempt refunded, until that is over', async () => {
    const seen = vi.fn(() => ({ ok: true }));
    const test = world(seen);
    await test.job();
    // A function's job too (`ctx.jobs`): not one slice of it starts.
    await test.job({ id: 'train', target: { kind: 'function', name: 'train' } });
    const slice = vi.fn(() => Promise.resolve({ kind: 'done' as const, result: {}, spentMs: 1 }));
    const functionJobs: FunctionJobsService = {
      forRun: () => {
        throw new Error('not asked here');
      },
      slice,
      announce: () => Promise.resolve()
    };
    let held = true;
    const getMaintenance = vi.fn((spaceId: number, environment: string) =>
      Promise.resolve(held && spaceId === 1 && environment === 'main' ? { since: MIDNIGHT_ISO } : undefined)
    );
    const worker = test.worker({ lookups: { ...test.lookups, getMaintenance }, functionJobs });

    expect(await worker.poll()).toBe(2);
    await settle();

    expect(getMaintenance).toHaveBeenCalledWith(1, 'main');
    expect(seen).not.toHaveBeenCalled();
    expect(slice).not.toHaveBeenCalled();
    expect((await test.read('train')).status).toBe('pending');
    expect(await test.read()).toMatchObject({
      status: 'pending',
      attempts: 0,
      runAt: MIDNIGHT + SPACE_MAINTENANCE_RETRY_MS,
      error: 'Waiting: the space is under maintenance'
    });

    held = false;
    test.advance(SPACE_MAINTENANCE_RETRY_MS);
    expect(await worker.poll()).toBe(2);
    await settle();

    expect(seen).toHaveBeenCalledTimes(1);
    expect(slice).toHaveBeenCalledTimes(1);
    expect((await test.read()).status).toBe('succeeded');
  });

  it('hands a job to another worker when the one holding it stops reporting', async () => {
    // A run that never finishes: the process is alive, the lease is not renewed, the job must not be stranded.
    const test = world(() => new Promise(() => {}));
    await test.job();

    const stalled = test.worker({ workerId: 'pod-a' });
    expect(await stalled.poll()).toBe(1);
    await settle();
    expect((await test.read()).workerId).toBe('pod-a');

    // Nobody renewed it. The takeover is the QUEUE's guarantee, so it is asserted where it lives.
    test.advance(2_000);
    const [taken] = await test.queue.claim({ workerId: 'pod-b', leaseMs: 1_000, limit: 5 });

    expect(taken.workerId).toBe('pod-b');
    expect(taken.attempts).toBe(2);
    expect(taken.history).toMatchObject([{ attempt: 1, status: 'lost', workerId: 'pod-a' }]);
  });

  // A worker that took its job's memory with it: the job runs next on a larger one, which says so, not on its twin.
  it('marks what it runs near its memory, once, and a larger worker runs it after this one dies', async () => {
    const warn = vi.spyOn(serverLog, 'warn').mockImplementation(() => undefined);
    // A run that never answers: the worker the kernel is about to end.
    const test = world(() => new Promise(() => {}));
    await test.job();
    const small = () => ({ mb: 512, ceilingMb: 1024 });
    let rssMb = 200;
    const holder = test.worker({
      workerId: 'pod-small',
      memory: small,
      readMemory: () => ({ rssMb, heapUsedMb: 120, heapLimitMb: 259 })
    });
    expect(await holder.poll()).toBe(1);
    await settle();

    await holder.watchMemory();
    expect((await test.read()).nearMemoryLimit ?? null).toBeNull();
    rssMb = 470;
    await holder.watchMemory();
    await holder.watchMemory();
    expect((await test.read()).nearMemoryLimit).toBe(true);
    expect(
      warn.mock.calls.filter(([, said]) => typeof said === 'string' && said.includes('near its memory (470 of 512 MiB'))
    ).toHaveLength(1);

    test.advance(2_000);
    expect(await test.worker({ workerId: 'pod-twin', memory: small }).poll()).toBe(0);
    expect(await test.worker({ workerId: 'pod-large', memory: () => ({ mb: 1024, ceilingMb: 1024 }) }).poll()).toBe(1);
    await settle();

    // Taken by the larger one; its run is refused here only by the dead one's single-flight key, which its process
    // would have taken with it (asserted in the queue, as the takeover above is).
    expect(await test.read()).toMatchObject({
      holderMemoryMb: 1024,
      needsMemoryMb: 513,
      history: [{ status: 'lost', workerId: 'pod-small', memoryMb: 512, nearMemoryLimit: true }]
    });
    expect(warn).toHaveBeenCalledWith('Actions', expect.stringContaining('a worker died running it'));
    warn.mockRestore();
  });

  it('refuses to run the same job twice while the first one is still going', async () => {
    const started = vi.fn(() => new Promise(() => {}));
    const test = world(started);
    await test.job();

    expect(await test.worker({ workerId: 'pod-a' }).poll()).toBe(1);
    await settle();
    test.advance(2_000);

    // pod-b takes the lease over, but the single-flight key pod-a still holds refuses the run.
    expect(await test.worker({ workerId: 'pod-b' }).poll()).toBe(1);
    await settle();

    expect(started).toHaveBeenCalledTimes(1);
    const job = await test.read();
    expect(job.status).toBe('pending');
    // Handed back rather than held against it: a refusal to double-run is not a failed attempt.
    expect(job.attempts).toBe(1);
  });

  /**
   * A replica with no room is not the job's fault, and not a run: what its history and its plan count are the runs that
   * started. Claimed, then turned away at the run's start for the replica's capacity (`over_capacity` — here its memory,
   * past a share of 0), the job goes back with its attempt refunded, its task never called and nothing recorded of it;
   * given room, it runs once and is recorded once.
   */
  it('hands back a job its replica has no room for, its attempt refunded and no run recorded of it', async () => {
    const ran = vi.fn(() => ({ ok: true }));
    const full = world(ran, undefined, { memoryShare: 0 });
    await full.job();

    expect(await full.worker().poll()).toBe(1);
    await settle();

    expect(await full.read()).toMatchObject({ status: 'pending', attempts: 0, history: [] });
    expect(ran).not.toHaveBeenCalled();
    expect(full.runs).toEqual([]);

    const roomy = world(ran);
    await roomy.job();
    await roomy.worker().poll();
    await settle();

    expect(ran).toHaveBeenCalledTimes(1);
    expect(roomy.runs.map(run => run.status)).toEqual(['completed']);
  });

  /**
   * The failure that used to empty the queue.
   *
   * A store that throws is not the job being wrong — it is the guards being unreachable — and counting it as an
   * attempt is how three attempts and a widening backoff turn a two-minute outage into every scheduled job in the
   * cluster marked `dead`, permanently.
   */
  it('gives the job back untouched when the shared store is unreachable', async () => {
    const ran = vi.fn(() => ({ ok: true }));
    const test = world(ran);
    await test.job();

    const unreachable = () => {
      throw new Error('Key/value storage is unavailable');
    };
    vi.spyOn(test.module.guards, 'begin').mockImplementationOnce(unreachable);

    await test.worker().poll();
    await settle();

    const held = await test.read();
    expect(held.status).toBe('pending');
    expect(held.attempts).toBe(0);
    expect(held.history).toEqual([]);
    expect(held.error).toContain('Waiting');
    expect(ran).not.toHaveBeenCalled();
  });

  it('retries a failure with a backoff, then leaves it for an operator', async () => {
    const test = world(() => {
      throw new Error('the provider said no');
    });
    await test.job({ maxAttempts: 2 });

    await test.worker().poll();
    await settle();
    let job = await test.read();
    expect(job.status).toBe('pending');
    expect(job.runAt).toBeGreaterThan(MIDNIGHT);

    // Nothing takes it before its backoff is up.
    expect(await test.worker().poll()).toBe(0);

    test.advance(10 * 60_000);
    await test.worker().poll();
    await settle();

    job = await test.read();
    // Out of attempts, it waits for somebody to read its runs: resumed once fixed, or cancelled.
    expect(job.status).toBe('paused');
    expect(job.error).toMatch(/^Set aside after 2 failed attempts: look at its runs/);
    expect(job.attempts).toBe(2);
    expect(job.history).toMatchObject([
      { attempt: 1, status: 'failed' },
      { attempt: 2, status: 'failed' }
    ]);
    // One failure of the work, not two: the first attempt says another follows it.
    expect(test.runs.map(run => [run.status, run.retried])).toEqual([
      ['failed', true],
      ['failed', undefined]
    ]);
  });

  it('says an attempt that another one recovered from was tried again, never a failure of the work', async () => {
    const run = vi
      .fn((): unknown => ({ ok: true }))
      .mockImplementationOnce(() => {
        throw new Error('the provider said no');
      });
    const test = world(run);
    await test.job();

    await test.worker().poll();
    await settle();
    test.advance(10 * 60_000);
    await test.worker().poll();
    await settle();

    expect((await test.read()).status).toBe('succeeded');
    expect(test.runs.map(each => [each.status, each.retried])).toEqual([
      ['failed', true],
      ['completed', undefined]
    ]);
  });

  it('counts at once a run stopped at a limit every attempt would meet: nothing tries it again', async () => {
    const test = world(() => {
      throw new ActionRunError('over_capacity', 'its requests are spent', 'requests');
    });
    await test.job();

    await test.worker().poll();
    await settle();

    expect((await test.read()).status).toBe('paused');
    expect(test.runs).toMatchObject([{ status: 'failed', limit: 'requests' }]);
    expect(test.runs[0].retried).toBeUndefined();
  });

  // "The flow ended failed" is true of every failure there is. What an operator opening the queue needs is which step
  // failed and what it said — the same, redacted, message the run history keeps.
  it('records which step failed and why, not only that the flow did', async () => {
    const test = world(() => {
      throw new Error('the provider said no');
    });
    await test.job({ maxAttempts: 1 });

    await test.worker().poll();
    await settle();

    const job = await test.read();
    expect(job.status).toBe('paused');
    expect(job.error).toContain('The last said: step "work" failed: the provider said no');
    expect(job.history).toMatchObject([
      { attempt: 1, status: 'failed', error: 'step "work" failed: the provider said no' }
    ]);
  });

  it('stops a running job when an operator cancels it', async () => {
    const test = world(
      (_params, ctx) =>
        new Promise((_resolve, reject) => {
          ctx.signal.addEventListener('abort', () => reject(new Error('aborted')));
        })
    );
    await test.job();

    const worker = test.worker({ leaseMs: 60_000 });
    await worker.poll();
    await settle();
    expect(worker.inFlight()).toBe(1);
    expect(worker.inFlightByEnvironment()).toEqual({ [jobInput().environment]: 1 });

    expect(await test.queue.cancel([1], jobInput().id)).toBe(true);
    // The flag is read at the next heartbeat, which is what reaches the replica actually running the flow — a
    // cancel almost never lands on the replica holding the job.
    await worker.beat();
    await settle();

    expect((await test.read()).status).toBe('cancelled');
    expect(worker.inFlight()).toBe(0);
    expect(worker.inFlightByEnvironment()).toEqual({});
  });

  it('drops a waiting job an operator cancels, without running it', async () => {
    const ran = vi.fn(() => ({ ok: true }));
    const test = world(ran);
    await test.job();

    expect(await test.queue.cancel([1], jobInput().id)).toBe(true);
    expect(await test.worker().poll()).toBe(0);
    expect(ran).not.toHaveBeenCalled();
    expect((await test.read()).status).toBe('cancelled');
  });

  it('repeats a finished job when an operator asks, keeping what already happened', async () => {
    const ran = vi.fn(() => ({ ok: true }));
    const test = world(ran);
    await test.job();

    await test.worker().poll();
    await settle();
    expect((await test.read()).status).toBe('succeeded');

    // The dashboard's repeat button: a job that went fine is allowed to go again.
    expect(await test.queue.requeue([1], jobInput().id)).toBe(true);
    expect((await test.read()).status).toBe('pending');

    await test.worker().poll();
    await settle();

    const job = await test.read();
    expect(ran).toHaveBeenCalledTimes(2);
    expect(job.status).toBe('succeeded');
    expect(job.history).toMatchObject([
      { attempt: 1, status: 'succeeded' },
      { attempt: 2, status: 'succeeded' }
    ]);
  });

  it('gives up on a job whose action was deleted, visibly', async () => {
    const test = world(() => ({ ok: true }), []);
    await test.job();

    await test.worker().poll();
    await settle();

    const job = await test.read();
    expect(job.status).toBe('dead');
    expect(job.error).toContain('no longer exists');
  });
});

/**
 * What a replica does when it is told to go — a deploy, a scale-down, a restart.
 *
 * One rule: the job it is RUNNING is finished here, and nothing else is. What is still waiting belongs to the queue the
 * replicas share, for whichever of them is running next — the one staying, or the one this deploy starts.
 */
describe('stopping a worker', () => {
  /** A run the test finishes when it says so, and a way to know it has started. */
  const gated = () => {
    let finish: () => void = () => {};
    let started: () => void = () => {};
    const running = new Promise<void>(resolve => {
      started = resolve;
    });
    const run = vi.fn(async () => {
      started();
      await new Promise<void>(resolve => {
        finish = resolve;
      });

      return { ok: true };
    });

    return { run, running, finish: () => finish() };
  };

  it('finishes the job it is running before it stops', async () => {
    const gate = gated();
    const test = world(gate.run);
    await test.job();

    const worker = test.worker({ workerId: 'pod-a', leaseMs: 60_000 });
    worker.start();
    await gate.running;

    let stopped = false;
    const stopping = worker.stop().then(() => {
      stopped = true;
    });
    await settle();
    expect(stopped).toBe(false);
    expect((await test.read()).status).toBe('running');

    gate.finish();
    await stopping;

    const job = await test.read();
    expect(job.status).toBe('succeeded');
    // Finished where it started: one attempt, no lost one for another replica to have picked up.
    expect(job.history).toMatchObject([{ attempt: 1, status: 'succeeded', workerId: 'pod-a' }]);
  });

  /**
   * The half that makes waiting safe. A job longer than its lease used to lose its claim the moment the drain began,
   * and another replica ran it again while this one was still finishing it.
   */
  it('keeps renewing its claim while it drains, so no other replica takes the job over', async () => {
    const gate = gated();
    const test = world(gate.run);
    await test.job();

    // The shortest heartbeat the worker keeps is one second, whatever the lease: a real second has to pass. Waited
    // for as the beat itself rather than a sleep a little longer, which a busy CI runner's late timer outlasts.
    const beat = vi.spyOn(test.queue, 'heartbeat');
    const worker = test.worker({ workerId: 'pod-a', leaseMs: 1_000 });
    worker.start();
    await gate.running;
    const stopping = worker.stop();

    // The lease it was claimed with runs out while it drains…
    test.advance(900);
    const beatsBefore = beat.mock.calls.length;
    await vi.waitFor(() => expect(beat.mock.calls.length).toBeGreaterThan(beatsBefore), { timeout: 4_000 });
    await beat.mock.results.at(-1)?.value;
    test.advance(900);

    // …and the heartbeat has moved it on, so a replica that is staying finds nothing to take.
    expect(await test.queue.claim({ workerId: 'pod-b', leaseMs: 1_000, limit: 5 })).toEqual([]);

    gate.finish();
    await stopping;

    expect((await test.read()).history).toMatchObject([{ attempt: 1, status: 'succeeded', workerId: 'pod-a' }]);
  });

  it('leaves what is still waiting in the queue, for the replica that runs next', async () => {
    const gate = gated();
    const test = world(gate.run);
    await test.job({ id: 'first' });
    await test.job({ id: 'second' });

    // One slot: it runs one job and the other waits behind it.
    const worker = test.worker({ workerId: 'pod-a', workers: 1, leaseMs: 60_000 });
    worker.start();
    await gate.running;
    const stopping = worker.stop();
    gate.finish();
    await stopping;

    const jobs = [await test.read('first'), await test.read('second')];
    const ran = jobs.filter(job => job.status === 'succeeded');
    const waiting = jobs.filter(job => job.status !== 'succeeded');
    expect(ran).toHaveLength(1);
    expect(waiting).toMatchObject([{ status: 'pending', attempts: 0, history: [] }]);

    // Untouched, and there for the next replica to take.
    const [taken] = await test.queue.claim({ workerId: 'pod-new', leaseMs: 60_000, limit: 5 });
    expect(taken.id).toBe(waiting[0].id);
  });

  it('hands back a job it claimed while being told to stop, without running it', async () => {
    const ran = vi.fn(() => ({ ok: true }));
    const test = world(ran);
    await test.job();

    // A claim that is still on its way when the stop arrives.
    let release: () => void = () => {};
    const claiming = new Promise<void>(resolve => {
      release = resolve;
    });
    let asked: () => void = () => {};
    const askedToClaim = new Promise<void>(resolve => {
      asked = resolve;
    });
    const claim = test.queue.claim;
    test.queue.claim = async options => {
      asked();
      await claiming;

      return claim(options);
    };

    const worker = test.worker({ workerId: 'pod-a', leaseMs: 60_000 });
    worker.start();
    await askedToClaim;
    const stopping = worker.stop();
    release();
    await stopping;

    expect(ran).not.toHaveBeenCalled();
    // Given back as it was: waiting, its attempt refunded, nothing written against it.
    expect(await test.read()).toMatchObject({ status: 'pending', attempts: 0, history: [] });
  });
});

describe('a call kept in the queue', () => {
  const callEntry: ActionEntry = {
    id: 'greet',
    document: {
      name: 'greet',
      output: { who: { type: 'json' } },
      nodes: {
        start: node('start', { type: 'trigger', action: 'call', params: { access: 'session' }, afterNode: 'work' }),
        work: node('work', { action: 'test.work', afterNode: 'ret' }),
        ret: node('ret', { action: 'flow.output', params: { values: '{"who": {{ work|json_encode }}}' } })
      }
    }
  };
  const ana = { id: 7, username: 'ana', email: 'ana@example.com', verified: true, permissions: [], roles: [] };

  it('runs as the visitor who made it, and keeps its answer for them alone', async () => {
    const test = world((_params, ctx) => ctx.user?.email ?? 'nobody', [callEntry]);
    const kept = await keepCall(test.queue, {
      spaceId: 1,
      environment: 'main',
      actionId: 'greet',
      input: {},
      user: ana,
      callerId: 'user:7'
    });
    if ('refused' in kept) {
      throw new Error(kept.refused);
    }

    expect(await readKeptCall(test.queue, 1, kept.jobId, kept.ticket)).toMatchObject({ status: 'queued' });
    // Kept by the real clock: the queue's is brought up to it.
    test.advance(Date.now() - MIDNIGHT);
    expect(await test.worker().poll()).toBe(1);
    await settle();

    expect(await readKeptCall(test.queue, 1, kept.jobId, kept.ticket)).toMatchObject({
      status: 'completed',
      output: { who: 'ana@example.com' }
    });
    // Another ticket reads nothing: the answer is the caller's.
    expect(await readKeptCall(test.queue, 1, kept.jobId, 'not-the-ticket')).toBeUndefined();
  });

  it('is the same call asked again under the same key, and nobody else’s', async () => {
    const test = world(() => 'ok', [callEntry]);
    const call = {
      spaceId: 1,
      environment: 'main' as const,
      actionId: 'greet',
      input: {},
      user: ana,
      callerId: 'user:7',
      idempotencyKey: 'submit-1'
    };
    const first = await keepCall(test.queue, call);
    const again = await keepCall(test.queue, call);
    const stranger = await keepCall(test.queue, { ...call, callerId: 'user:8' });

    expect(again).toEqual(first);
    // A different caller under the same key is a different call: kept on its own, never handed the first one's ticket.
    expect('refused' in stranger || ('jobId' in first && stranger.jobId !== first.jobId)).toBe(true);
  });

  /**
   * The page's first try reached a worker, which ran it, and the answer was lost on the way back: the page keeps the
   * call under the key it was first sent with (`deliverCall`), and the kept call answers with that run — the task is
   * not run a second time, nor a second run recorded.
   */
  it('answers with the run its first try began, under the same key, never running it again', async () => {
    const ran = vi.fn((_params: unknown, ctx: { user?: { email?: string } }) => ctx.user?.email ?? 'nobody');
    const test = world(ran, [callEntry], undefined, undefined, { replayTtlMs: 60_000 });
    const firstTry = {
      spaceId: 1,
      actionId: 'greet',
      callerId: 'user:7',
      input: {},
      idempotencyKey: 'call-lost-answer',
      ttlMs: 10_000
    };
    const run = await test.module.guards.begin(firstTry);
    await test.module.guards.end(run, { runId: run.runId, status: 'completed', output: { who: 'ana@example.com' } });

    const kept = await keepCall(test.queue, {
      spaceId: 1,
      environment: 'main',
      actionId: 'greet',
      input: {},
      user: ana,
      callerId: 'user:7',
      idempotencyKey: 'call-lost-answer'
    });
    if ('refused' in kept) {
      throw new Error(kept.refused);
    }

    test.advance(Date.now() - MIDNIGHT);
    expect(await test.worker().poll()).toBe(1);
    await settle();

    expect(await readKeptCall(test.queue, 1, kept.jobId, kept.ticket)).toMatchObject({
      status: 'completed',
      runId: run.runId,
      output: { who: 'ana@example.com' }
    });
    expect(ran).not.toHaveBeenCalled();
    expect(test.runs).toEqual([]);
  });

  it('answers a refusal once, never running it again', async () => {
    const test = world(() => Promise.reject(new ActionRefusal('No more seats')), [callEntry]);
    const kept = await keepCall(test.queue, {
      spaceId: 1,
      environment: 'main',
      actionId: 'greet',
      input: {},
      user: ana,
      callerId: 'user:7'
    });
    if ('refused' in kept) {
      throw new Error(kept.refused);
    }

    test.advance(Date.now() - MIDNIGHT);
    await test.worker().poll();
    await settle();

    expect(await readKeptCall(test.queue, 1, kept.jobId, kept.ticket)).toMatchObject({
      status: 'failed',
      error: 'No more seats'
    });
    expect((await test.read(kept.jobId)).status).toBe('failed');
  });
});
