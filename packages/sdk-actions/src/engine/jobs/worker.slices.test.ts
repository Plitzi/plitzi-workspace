import { describe, expect, it, vi } from 'vitest';

import { settle, world } from './tests/jobWorld';

import type { SliceRunRecord } from './sliceRecord';
import type { FunctionJobsService, JobSliceOutcome } from '../../functions/jobs';

/**
 * A job of the functions asking for a size its plan no longer includes was failed for good, what it had saved with it:
 * a plan raised again could not resume it. Set aside, it waits for its owner to change the size or the plan.
 */
describe('a slice its plan refuses before it starts', () => {
  it('sets its job aside, its attempt given back, saying why and what to do', async () => {
    const test = world(() => ({ ok: true }));
    const why = 'This task asks to be medium (128 MB of memory), and its space’s plan allows up to small (32 MB)';
    const functionJobs: FunctionJobsService = {
      forRun: () => {
        throw new Error('not asked here');
      },
      slice: () => Promise.resolve({ kind: 'setAside', why }),
      announce: () => Promise.resolve()
    };
    await test.job({ id: 'train', target: { kind: 'function', name: 'train' } });

    expect(await test.worker({ functionJobs }).poll()).toBe(1);
    await settle();

    expect(await test.read('train')).toMatchObject({
      status: 'paused',
      attempts: 0,
      error: expect.stringContaining(`Set aside at once: it reached a limit its plan sets`) as string
    });
    expect((await test.read('train')).error).toContain(why);
  });
});

/** A slice ran on a runner, which counts it as its own work: how the job went is the worker's to count, once. */
describe('a slice that ran, as it is counted', () => {
  const ranAs = async (outcome: JobSliceOutcome, maxAttempts = 3) => {
    const test = world(() => ({ ok: true }));
    const onSlice = vi.fn<(record: SliceRunRecord) => void>();
    const functionJobs: FunctionJobsService = {
      forRun: () => {
        throw new Error('not asked here');
      },
      slice: () => Promise.resolve(outcome),
      announce: () => Promise.resolve()
    };
    await test.job({ id: 'train', target: { kind: 'function', name: 'train' }, maxAttempts });
    await test.worker({ functionJobs, onSlice }).poll();
    await settle();

    return onSlice.mock.calls.map(([{ durationMs, end }]) => ({ durationMs, end }));
  };
  const failed = { kind: 'failed', error: 'no', final: false, refused: false, spentMs: 40 } as const;

  it('is a failure only when nothing tries it again', async () => {
    expect(await ranAs(failed)).toEqual([{ durationMs: 40, end: { failed: 'error', retried: true } }]);
    expect(await ranAs(failed, 1)).toEqual([{ durationMs: 40, end: { failed: 'error' } }]);
    expect(await ranAs({ ...failed, final: true })).toEqual([{ durationMs: 40, end: { failed: 'error' } }]);
  });

  it('is no failure when it reached a limit, refused, went on later or was done', async () => {
    expect(await ranAs({ ...failed, limit: 'cpu' })).toEqual([{ durationMs: 40, end: { limit: 'cpu' } }]);
    expect(await ranAs({ ...failed, final: true, refused: true })).toEqual([
      { durationMs: 40, end: { refused: true } }
    ]);
    expect(await ranAs({ kind: 'stopped', stop: 'limit', saved: false, spentMs: 9 })).toEqual([
      { durationMs: 9, end: { limit: 'time' } }
    ]);
    expect(await ranAs({ kind: 'stopped', stop: 'limit', saved: true, spentMs: 9 })).toEqual([{ durationMs: 9 }]);
    expect(await ranAs({ kind: 'done', result: 1, spentMs: 5 })).toEqual([{ durationMs: 5 }]);
  });

  it('is not counted when it never started', async () => {
    expect(await ranAs({ kind: 'wait', delayMs: 10, why: 'full' })).toEqual([]);
  });
});
