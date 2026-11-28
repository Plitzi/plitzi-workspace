import type { ActionAccess, ActionRunLimit, ActionTriggerType } from './ActionTypes';
import type { Environment } from './CommonTypes';
import type { SpaceRevision } from './ServerAdapterTypes';
import type { RunUser } from './ServerTypes';

/**
 * The durable queue the server's work waits in: a schedule's fires, the runs set for later, and the jobs of the spaces'
 * functions — one queue, one contract (`JobQueue`), whatever store a deployment keeps it in.
 */

/**
 * Where a job is, as the only durable answer to "did it happen".
 *
 * `pending` is waiting to be taken, `running` is held by a worker under a lease, `paused` is set aside until somebody
 * resumes it — a job of a space's functions with what it saved, one that failed every attempt it was given (for somebody
 * to read its runs and resume it once fixed, every attempt again, or cancel it), one no worker may hold — and the other
 * four are terminal, except that an operator may put a `failed`, `dead` or `cancelled` one back to `pending`. `dead` is
 * a job that can never run: its action is gone or switched off, or a visitor's call was kept past a day.
 */
export type JobStatus = 'pending' | 'running' | 'paused' | 'succeeded' | 'failed' | 'dead' | 'cancelled';

/** A run of one of the space's actions: a schedule's fire, a run set for later, a call kept until it could run. */
export type ActionJobTarget = {
  kind: 'action';
  /** The action, by its identifier. */
  name: string;
  /** The trigger it is run through — what the action's document lets start it this way. */
  trigger: ActionTriggerType;
  /**
   * For a call kept in the queue because nothing could run it then (no worker, no runner): who made it, as the
   * session said when it was accepted — the run is theirs, with their permissions, however long after — and how the
   * transport named them (`user:<id>`, `ip:<address>`).
   */
  user?: RunUser;
  /**
   * Its action runs the space's own code — a step of its functions: what a worker leaves in the queue while its runs
   * wait for a functions runner with room (`claim({ takes })`), taking the jobs that need none meanwhile. Set as
   * the job is queued, from the action's document; absent, it runs none.
   */
  code?: true;
  callerId?: string;
  /** The key the caller named the call by: a call that did run before it was kept answers with that run instead. */
  idempotencyKey?: string;
  /** The page's origin, and the version of the space it was published at: what the call would have run with then. */
  origin?: string;
  at?: SpaceRevision;
  /** The secret the caller reads the call's answer with (`QueuedCallStatus`): the job's id alone is not enough. */
  ticket?: string;
  /** The tenant it was started in: it runs in that tenant, as the run that started it did. */
  tenant?: RunTenant;
};

/** A call kept in the queue, as its caller reads it: where it is, and once it ran, what it answered. */
export type QueuedCallStatus =
  | { status: 'queued' | 'running'; jobId: string; attempts: number }
  | {
      status: 'completed' | 'failed';
      jobId: string;
      runId: string;
      output: Record<string, unknown>;
      error?: string;
      code?: string;
      reason?: string;
    };

/**
 * One of the space's functions' jobs (`defineFunctions({ jobs })`), run slice by slice — kept as it was when it started:
 * who started it, who may watch it, and the code it runs.
 */
export type FunctionJobTarget = {
  kind: 'function';
  /** The job, by the name its functions declare it under. */
  name: string;
  /** Who started it: `ctx.user` in every slice, and the one who may always watch it. */
  user?: RunUser;
  /** Who else may watch it (`$job:<id>`): the job's `watch`, as it was declared when it started. */
  watch?: ActionAccess;
  /** The version of the space's code it was started from: every slice runs that code, whatever is published after. */
  at?: SpaceRevision;
  /** The tenant it was started in: every slice runs in it. */
  tenant?: RunTenant;
};

/**
 * The tenant a run is for, in a space that serves many businesses (RFC 0035): what its stores, its realtime topics and
 * its jobs are kept under — named by where the request that started it arrived, never by anything it carried.
 */
export type RunTenant = { id: string; slug: string };

/** What a job runs: one of the space's actions, or one of its functions' jobs. */
export type JobTarget = ActionJobTarget | FunctionJobTarget;

/** How far a job is, as its code last said (`job.report`). */
export type JobProgress = {
  /** From 0 to 1. */
  fraction: number;
  /** What it is doing, in its own words: `epoch 3 of 10`. */
  step?: string;
  /** Epoch ms, by the queue's clock. */
  at: number;
};

/**
 * One go at a job, kept forever on the job itself.
 *
 * `lost` is the attempt nobody reported: a worker took the job, its lease ran out, and another worker found it
 * abandoned. It is the record of a replica that died mid-run, which is otherwise the one failure that leaves no
 * trace anywhere — and the reason this list exists rather than a single `error` field.
 */
export type JobAttempt = {
  attempt: number;
  status: 'succeeded' | 'failed' | 'cancelled' | 'paused' | 'lost';
  /** Epoch ms, from the QUEUE's clock — never a worker's own. */
  startedAt: number;
  endedAt: number;
  /** Which worker held it, so a bad replica is identifiable from the history alone. */
  workerId: string;
  /** The run this attempt became, when it got far enough to be one. Joins to the run history. */
  runId?: string;
  error?: string;
  /** The error is the code's own refusal (`ActionRefusal`), written for whoever asked — what a job's watcher may read. */
  refused?: true;
  /**
   * The limit the attempt was stopped at, when it was one (`memory`, `cpu`, `calls`…): what tells a job set aside
   * because its code needs more than its plan gives it — which a schedule waits on rather than firing into again —
   * from one set aside for anything else.
   */
  limit?: ActionRunLimit;
  /** What the worker that held it may hold, in MiB, when it said. */
  memoryMb?: number;
  /** That worker said it neared its memory while it held the job: a `lost` one then needs a larger worker. */
  nearMemoryLimit?: true;
};

/** What starting a job needs. Everything else is the queue's to fill in. */
export type JobInput = {
  /**
   * The job's identity, and the whole of its exactly-once guarantee.
   *
   * A schedule derives it from the fire it belongs to — `schedule:<space>:<action>:<instant>` — so two replicas
   * reaching the same fire write the same id and the second one is a no-op. Enqueue is idempotent by this, which
   * is what lets a producer crash between enqueuing and recording that it did.
   */
  id: string;
  spaceId: number;
  environment: Environment;
  /** What it runs — see {@link JobTarget}. */
  target: JobTarget;
  input: Record<string, unknown>;
  /** The instant this job was due, as the schedule stored it. Epoch ms. */
  dueAt: number;
  maxAttempts: number;
  /** Fires that went by unclaimed before this one. Shown to an operator; never acted on. */
  missed?: number;
  /**
   * The least a worker must be able to hold to take it, in MiB: set once a worker died running it near its memory — or
   * a second worker in a row died running it — more than that one could, so it runs next on a larger one, whatever
   * spaces that one is kept for, and is set aside (`paused`) when no worker of the deployment may hold that much.
   * Absent, any worker that takes its space takes it. Given on enqueue, the job starts there: a schedule's next fire
   * after one that needed a larger worker.
   */
  needsMemoryMb?: number;
  /**
   * What a run set to run later (`trigger: 'later'`) was named by: setting it again under the same name replaces the
   * one still waiting, and cancelling it by name drops it.
   */
  key?: string;
};

/** One unit of work the queue is holding, as an operator sees it. */
export type Job = JobInput & {
  status: JobStatus;
  /** Epoch ms before which no worker may take it — a retry's backoff, or the moment it was enqueued. */
  runAt: number;
  attempts: number;
  /** While `running`: the instant the holder's claim lapses and another worker may take it over. */
  leaseUntil?: number;
  workerId?: string;
  runId?: string;
  /** Set by an operator who wants it stopped; the worker holding it reads this and aborts. */
  cancelRequested?: boolean;
  /** Set to set a running job aside: the worker holding it stops it, and it waits as `paused` until resumed. */
  pauseRequested?: boolean;
  createdAt: number;
  updatedAt: number;
  /** Why the last attempt ended badly. */
  error?: string;
  history: JobAttempt[];
  /** What a job of the space's functions last saved (`job.save`): where its next slice starts from. */
  state?: unknown;
  progress?: JobProgress;
  /** What a job of the space's functions answered, once it succeeded. */
  result?: unknown;
  /** How long it has run, every slice together, in ms — what its total duration is held to. */
  activeMs?: number;
  /** What the worker that last claimed it may hold, in MiB, when its claim said (`claim`'s `memory`). */
  holderMemoryMb?: number;
  /** The worker that last claimed it said it neared its memory holding it (`heartbeat`'s `nearMemoryLimit`). */
  nearMemoryLimit?: true;
};

/** What a panel may do to a job: set it aside, put it back, stop it, or run a finished one again. */
export type JobControlAction = 'pause' | 'resume' | 'cancel' | 'retry';

/**
 * A job as the space's editors read it in the builder — what it runs, where it is and how far — without what it was
 * given, saved or answered (its code's own, up to megabytes) and with who started it said by name alone. What a job
 * does not have is absent where the server writes it and `null` once GraphQL has carried it: both are allowed.
 */
export type SpaceJob = Pick<
  Job,
  'id' | 'environment' | 'status' | 'attempts' | 'maxAttempts' | 'dueAt' | 'createdAt' | 'updatedAt'
> & {
  kind: JobTarget['kind'];
  /** The action's identifier, or the job's name as the functions declare it. */
  name: string;
  /** For a run of an action: the trigger it runs through — `schedule`, `later`. */
  trigger?: ActionTriggerType | null;
  /** For a job of the functions: who started it, by username or email. */
  startedBy?: string | null;
  /** From 0 to 1, as its code last reported. */
  progress?: number | null;
  /** What it is doing, in its code's words. */
  step?: string | null;
  error?: string | null;
  activeMs?: number | null;
  pauseRequested?: boolean | null;
  cancelRequested?: boolean | null;
  key?: string | null;
  missed?: number | null;
};
