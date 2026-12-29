import type { JobSliceOutcome } from '../../functions/jobs';
import type { RunEnd } from '@plitzi/sdk-kernel/stats';
import type { Job } from '@plitzi/sdk-shared';

/** A slice of a function's job that ran, as the process's stats count it: whose, how long, and how it ended. */
export type SliceRunRecord = { job: Job; durationMs: number; end?: RunEnd };

const endOf = (job: Job, outcome: JobSliceOutcome): RunEnd | undefined => {
  if (outcome.kind === 'stopped') {
    // Out of its time in one go with nothing saved: the next slice starts it over.
    return outcome.stop === 'limit' && !outcome.saved ? { limit: 'time' } : undefined;
  }

  if (outcome.kind !== 'failed') {
    return undefined;
  }

  if (outcome.refused) {
    return { refused: true };
  }

  if (outcome.limit) {
    return { limit: outcome.limit };
  }

  return { failed: 'error', ...(!outcome.final && job.attempts < job.maxAttempts ? { retried: true } : {}) };
};

/** What a slice's outcome is counted as — nothing for one that never started. */
export const sliceRecordOf = (job: Job, outcome: JobSliceOutcome): SliceRunRecord | undefined => {
  if (outcome.kind === 'wait' || outcome.kind === 'setAside') {
    return undefined;
  }

  const end = endOf(job, outcome);

  return { job, durationMs: outcome.spentMs, ...(end ? { end } : {}) };
};
