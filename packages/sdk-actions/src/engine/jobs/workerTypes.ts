import type { MemoryReading } from './memoryWatch';
import type { SliceRunRecord } from './sliceRecord';
import type { FunctionJobsService } from '../../functions/jobs';
import type { JobClaimMemory, JobQueue, JobSpaces, JobWake } from '../../types';
import type { ActionsModule } from '../module';
import type { ActionLookups } from '../types';
import type { ProcessLoad } from '@plitzi/sdk-kernel/stats';

// The job worker's options and what it answers, apart from `worker.ts`: what it is told, and what it is asked.
export type JobWorkerOptions = {
  queue: JobQueue;
  lookups: ActionLookups;
  module: ActionsModule;
  /** What runs a job of a space's functions (`function` on the job), slice by slice. Absent, such a job waits. */
  functionJobs?: FunctionJobsService;
  /** Told how each slice it ran ended: what the process's stats count (`recordedSlice`). */
  onSlice?: (record: SliceRunRecord) => void;
  /**
   * How many jobs this replica runs AT ONCE.
   *
   * The number that decides whether five hundred queued jobs take five minutes or an hour, and it is a deployment's
   * to set because only it knows what its jobs do: flows that wait on somebody else's API are cheap to hold many of,
   * flows that render or transform are not. Zero makes this replica a producer only — which is how a deployment
   * dedicates a pod to running jobs and leaves the ones serving pages alone. With `memory`, it is the most: near its
   * memory the replica takes no new job, whatever slots it has, and takes no more at once than its memory has room for.
   * Near all of its CPU it takes none either. A slot is taken again as soon as its job ends.
   *
   * Past its share (`concurrency.perSpace`) a space's jobs take only the slots no other space's work waits for.
   */
  workers?: number;
  /** How often a worker with a free slot looks for work. Default 1s. */
  pollMs?: number;
  /** Told a job is due now (`JobWake.listen`): it looks at once, rather than on its next look. */
  wake?: JobWake;
  /**
   * Which spaces' jobs this replica takes, asked on every claim: a worker kept for some spaces takes theirs alone, the
   * others every space but those. Absent, every space's.
   */
  spaces?: () => JobSpaces | undefined;
  /**
   * What this replica may hold and the most any of the deployment's may, asked on every claim (`JobClaimMemory`): a job
   * a worker died running is then left to one that may hold more, or set aside when none may. Absent, as it always was.
   */
  memory?: () => JobClaimMemory | undefined;
  /**
   * Whose jobs this replica takes besides its own while it has more than one slot free, asked on every claim: a larger
   * worker kept for the heavy jobs helps the others while it is idle, and keeps a slot for what only it may run.
   * Absent, its own alone.
   */
  helps?: () => JobSpaces | undefined;
  /**
   * How often, while it holds jobs, this replica reads how near its memory it is (with `memory`): near it, it marks
   * them (`heartbeat`'s `nearMemoryLimit`), so that should it die, they run next on a larger worker. Default 1s.
   */
  memoryWatchMs?: number;
  /** This process's memory, as the watch reads it. Default `process.memoryUsage.rss()` and V8's heap. */
  readMemory?: () => MemoryReading;
  /** This process's CPU and event loop, as a claim reads them: past `LOAD_LIMITS` it takes nothing. Default `processLoad`. */
  readLoad?: () => ProcessLoad;
  /**
   * How long a claim is held before another worker may take the job over.
   *
   * The failover window, in other words: a replica that is killed has its jobs picked up this long afterwards. It
   * is renewed every third of its length while a job runs, so a long flow keeps its claim and a dead process does
   * not. Shorter is a faster recovery and a higher chance of taking a job away from a worker that was merely
   * stalled; the single-flight key is what makes that safe rather than doubled.
   */
  leaseMs?: number;
  /** First retry delay, doubling per attempt, and the ceiling it doubles up to. */
  backoff?: { baseMs?: number; maxMs?: number };
  /** Names this replica in the job history, so a bad one is identifiable. Defaults to the process and a random id. */
  workerId?: string;
  /** Every failure, in place of the default report. By default a claim or a heartbeat that fails is a warning, and an
   *  error once it has kept failing for a minute (see `createFailureStreak`); anything else is an error at once. */
  onError?: (error: unknown) => void;
};

export type JobWorker = {
  /** One pass: claim what fits in the free slots and start it. Exposed for a deployment that drives its own loop. */
  poll: () => Promise<number>;
  /**
   * Renews every claim this worker holds, and aborts the ones an operator asked to cancel.
   *
   * Exposed beside `poll` for the same reason: a deployment driving its own loop owns both halves, and a worker
   * that polls without beating loses its jobs to the next replica halfway through them.
   */
  beat: () => Promise<void>;
  /** Reads how near its memory this replica is, and marks the jobs it holds when near — `start` does it every second. */
  watchMemory: () => Promise<void>;
  start: () => void;
  /**
   * Stops claiming, then waits for every job this worker is running to FINISH — however long past its lease that is.
   *
   * The heartbeat keeps renewing their claims meanwhile, so no other replica takes a job over while this one is still
   * running it, and an operator's cancel still reaches it. Each wait is bounded by the run's own timeout, which is
   * the number an orchestrator's grace period has to cover: a pod killed before that loses the run to a lease that
   * lapses, and another replica runs it again.
   */
  stop: () => Promise<void>;
  inFlight: () => number;
  /** The jobs it holds, by the environment each is of. */
  inFlightByEnvironment: () => Record<string, number>;
};
