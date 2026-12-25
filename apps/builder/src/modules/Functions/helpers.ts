import { DEFAULT_FUNCTION_ASKED_LIMITS, FUNCTION_ROUTES_PREFIX, isTerminalJobStatus } from '@plitzi/sdk-shared/actions';

import type { SourceFunctions, SourceJob, SourcePlace, SourceRoute, SourceTask } from './editor/source';
import type { SourceMark } from './editor/sourceMarks';
import type { Text } from '@codemirror/state';
import type {
  ActionAccess,
  FunctionsManifest,
  FunctionsProblem,
  FunctionTaskManifest,
  FunctionAskedLimits,
  FunctionSize,
  JobControlAction,
  SpaceAction,
  SpaceJob
} from '@plitzi/sdk-shared';

/** What a space's functions start as: one file and one task already written, to change rather than to learn from blank. */
export const STARTER_FILES: Record<string, string> = {
  'index.ts': `import { defineFunctions } from '@plitzi/sdk-runtime';

export default defineFunctions({
  // The hosts ctx.fetch may reach — anything else is refused before it leaves: ['api.example.com', '*.example.com']
  allow: { hosts: [] },
  tasks: [
    {
      namespace: 'hello',
      action: 'greet',
      title: 'Greet',
      description: 'Says hello, and counts how many times it has.',
      params: { name: { type: 'text', label: 'Name', defaultValue: 'world', canBind: true } },
      run: async ({ name }: { name: string }, ctx) => {
        const count = await ctx.kv.increment('greetings', 1);
        ctx.log('greeting', name, count);

        return { message: \`Hello, \${name}\`, count };
      }
    }
  ]
});
`
};

/** Where a problem is, as a person reads it: `lib/feed.ts:12:4`. */
export const problemPlace = ({ file, line, column }: FunctionsProblem): string =>
  file ? `${file}${line ? `:${String(line)}${column ? `:${String(column)}` : ''}` : ''}` : 'functions';

/** The params a Try sends, from what was typed: a JSON object, or the reason it is not one. */
export const readParams = (text: string): { params: Record<string, unknown> } | { error: string } => {
  try {
    const value: unknown = JSON.parse(text.trim() || '{}');
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      return { params: Object.fromEntries(Object.entries(value)) };
    }
  } catch {
    // Answered below, the same as JSON that is not an object.
  }

  return { error: 'Params are a JSON object, by name: { "name": "Ada" }' };
};

/** A task's name, as a step addresses it: `orders.sync`. */
export const taskNameOf = (task: Pick<FunctionTaskManifest, 'namespace' | 'action'>): string =>
  `${task.namespace}.${task.action}`;

/** What a Try starts from: each param at the value the task declared for it — what a new step would start from. */
export const paramDefaults = (task: FunctionTaskManifest | undefined): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(task?.params ?? {}).map(([name, param]) => [
      name,
      param.defaultValue ??
        (param.type === 'boolean' ? false : param.type === 'elements' || param.type === 'list' ? [] : '')
    ])
  );

/** A route key, read for showing: its method, and the address it answers at under `prefix`. */
export const routeParts = (route: string, prefix: string): { method: string; path: string } => {
  const [method = '', path = ''] = route.trim().split(/\s+/);

  return { method, path: `${prefix}${path}` };
};

/** A new file's name as typed, made a file's: trimmed, and a TypeScript one when it says nothing else. */
export const newFileName = (typed: string): string => {
  const name = typed.trim();

  return !name || /\.(ts|js|mjs|json)$/.test(name) ? name : `${name}.ts`;
};

/** A param's value as a field shows it: text as it is, a number as its digits, anything else as nothing. */
export const fieldText = (value: unknown): string =>
  typeof value === 'string' ? value : typeof value === 'number' ? String(value) : '';

/**
 * The CPU a task may ask for from the panel, in milliseconds: from the default an invocation gets to a second, in steps
 * a person can tell apart. More than that is asked for in the code, up to what the server allows.
 */
export const TIME_LIMIT = {
  min: DEFAULT_FUNCTION_ASKED_LIMITS.cpuMs,
  max: 1000,
  step: 50,
  presets: [DEFAULT_FUNCTION_ASKED_LIMITS.cpuMs, 250, 500, 1000]
} as const;

/** A task as the panel lists it: what the source declares right now, where, and whether a save has it yet. */
export type ListedTask = FunctionTaskManifest & {
  limits?: FunctionAskedLimits;
  /** Where it is written — none while the source has not been read, when the saved list is all there is. */
  at?: SourcePlace;
  /** In the saved draft too: what Try can run. A task only written so far is run once it is saved. */
  saved: boolean;
};

type Unreadable = SourceFunctions['unreadable'][number]['of'];

/**
 * What the source declares, and — where some of it cannot be read without running it — the last save's entries it did
 * not read: the code a panel cannot follow is listed as saved, never as gone.
 */
const withSaved = <T>(
  source: SourceFunctions,
  of: Unreadable,
  read: readonly T[],
  saved: readonly T[],
  nameOf: (entry: T) => string
): T[] => {
  if (!source.unreadable.some(entry => entry.of === of)) {
    return [...read];
  }

  const names = new Set(read.map(nameOf));

  return [...read, ...saved.filter(entry => !names.has(nameOf(entry)))];
};

/**
 * A task's params as the code reads, with those it could not read as the last save has them — what the platform ran.
 * One neither read nor saved is not listed: a task only written so far is not run until it is saved.
 */
const paramsWithSaved = (
  params: SourceTask['params'],
  unread: SourceTask['unreadParams'],
  saved: FunctionTaskManifest | undefined
): SourceTask['params'] => {
  if (!unread || !saved) {
    return params;
  }

  if (unread === 'all') {
    return saved.params;
  }

  const kept = unread.flatMap(name => (Object.hasOwn(saved.params, name) ? [[name, saved.params[name]] as const] : []));

  return { ...params, ...Object.fromEntries(kept) };
};

/**
 * The tasks to list: what the source declares as it is written — so the list follows the code — or, until the source
 * has been read, what the last save declared.
 */
export const listedTasks = (source: SourceFunctions | undefined, manifest: FunctionsManifest | null): ListedTask[] => {
  const saved = (manifest?.tasks ?? []).map(task => ({ ...task, saved: true }));
  if (!source?.defined) {
    return saved;
  }

  const savedByName = new Map(saved.map(task => [taskNameOf(task), task]));
  const read = source.tasks.map(({ unreadParams, ...task }): ListedTask => {
    const savedTask = savedByName.get(taskNameOf(task));

    return { ...task, params: paramsWithSaved(task.params, unreadParams, savedTask), saved: savedTask !== undefined };
  });

  return withSaved(source, 'tasks', read, saved, taskNameOf);
};

const countOf = (count: number, noun: string): string =>
  count === 0 ? `no ${noun}s` : `${String(count)} ${noun}${count === 1 ? '' : 's'}`;

/** How many the code declares, as the header says it: `32 tasks · 1 route · no jobs`. */
export const declaredLabel = ({ tasks, routes, jobs }: { tasks: number; routes: number; jobs: number }): string =>
  [countOf(tasks, 'task'), countOf(routes, 'route'), countOf(jobs, 'job')].join(' · ');

/** A time as the panel says it: milliseconds under a second, seconds from one. */
export const timeLabel = (ms: number): string => (ms < 1000 ? `${String(ms)} ms` : `${String(ms / 1000)} s`);

/** What a new task is called as a step: lowercase words joined by dashes — `orders`, `sync-week`. */
export const isTaskWord = (value: string): boolean => /^[a-z][a-z0-9-]*$/.test(value);

/** A step's title from its action, until somebody writes one: `feed-week` reads `Feed week`. */
export const titleFromAction = (action: string): string =>
  action ? `${action.charAt(0).toUpperCase()}${action.slice(1).replaceAll('-', ' ')}` : '';

/** A route as the panel lists it: its key, and where it is written once the source has been read. */
export type ListedRoute = Pick<SourceRoute, 'key'> & { at?: SourcePlace };

/** The routes to list: the source's as written, or — until it has been read — the last save's. */
export const listedRoutes = (
  source: SourceFunctions | undefined,
  manifest: FunctionsManifest | null
): ListedRoute[] => {
  const saved = (manifest?.routes ?? []).map(key => ({ key }));

  return source?.defined ? withSaved(source, 'routes', source.routes, saved, route => route.key) : saved;
};

/** The hosts `ctx.fetch` may reach: the source's as written — with the last save's where the code works them out. */
export const listedHosts = (source: SourceFunctions | undefined, manifest: FunctionsManifest | null): string[] => {
  const saved = manifest?.hosts ?? [];

  return source?.defined ? withSaved(source, 'hosts', source.hosts, saved, host => host) : saved;
};

/** The namespace a new task is offered: the one the tasks already share, the first one's, or none. */
export const usualNamespace = (tasks: readonly ListedTask[]): string => tasks[0]?.namespace ?? '';

/**
 * The CPU a task runs with, and whether it chose it: its own `limits.cpuMs`, else the one every task of the space gets
 * from `defineFunctions`, else the server's default.
 */
export const cpuOf = (task: ListedTask, shared: FunctionAskedLimits | undefined): { ms: number; asked: boolean } => {
  if (task.limits?.cpuMs !== undefined) {
    return { ms: task.limits.cpuMs, asked: true };
  }

  return { ms: shared?.cpuMs ?? DEFAULT_FUNCTION_ASKED_LIMITS.cpuMs, asked: false };
};

/**
 * The size a task runs at, and whether it chose it: its own `limits.size`, else the one every task of the space gets
 * from `defineFunctions`, else small.
 */
export const sizeOf = (
  task: ListedTask,
  shared: FunctionAskedLimits | undefined
): { size: FunctionSize; asked: boolean } => {
  if (task.limits?.size !== undefined) {
    return { size: task.limits.size, asked: true };
  }

  return { size: shared?.size ?? DEFAULT_FUNCTION_ASKED_LIMITS.size, asked: false };
};

/** A size as the panel names it. */
export const SIZE_LABELS: Record<FunctionSize, string> = { small: 'Small', medium: 'Medium', large: 'Large' };

/** An action with a step that runs a task, as the panel links to it. */
export type TaskUser = { identifier: string; name: string };

/** The actions that run each task, by its step's name (`shop.read`): a step of theirs names it, once or more. */
export const usersByTask = (actions: Readonly<Record<string, SpaceAction>>): Map<string, TaskUser[]> => {
  const users = new Map<string, TaskUser[]>();
  Object.values(actions).forEach(({ identifier, name, document }) => {
    const run = new Set(
      Object.values(document.nodes)
        .filter(node => node.type === 'task')
        .map(node => node.action)
    );
    run.forEach(task => users.set(task, [...(users.get(task) ?? []), { identifier, name }]));
  });

  return users;
};

/** `index.ts:12`: where an entry is written, as its row says it on hover — none until the source has been read. */
export const placeLabel = (at: SourcePlace | undefined): string | undefined =>
  at ? `${at.file}:${String(at.line)}` : undefined;

/**
 * What the editor marks in the file open: every task, route and job written there — the tasks with their lens (time,
 * size, the actions that run them, whether a save has them).
 */
export const sourceMarksOf = ({
  file,
  tasks,
  routes,
  jobs,
  sharedLimits,
  users
}: {
  file: string;
  tasks: readonly ListedTask[];
  routes: readonly ListedRoute[];
  jobs: readonly ListedJob[];
  sharedLimits: FunctionAskedLimits | undefined;
  users: ReadonlyMap<string, readonly TaskUser[]>;
}): SourceMark[] => [
  ...tasks.flatMap((task): SourceMark[] => {
    if (task.at?.file !== file) {
      return [];
    }

    const name = taskNameOf(task);
    const cpu = cpuOf(task, sharedLimits);

    return [
      {
        kind: 'task',
        name,
        title: task.title || name,
        from: task.at.start,
        to: task.at.end,
        lens: {
          of: 'task',
          cpu: timeLabel(cpu.ms),
          cpuAsked: cpu.asked,
          size: SIZE_LABELS[sizeOf(task, sharedLimits).size],
          usedBy: users.get(name)?.length ?? 0,
          saved: task.saved
        }
      }
    ];
  }),
  ...routes.flatMap((route): SourceMark[] => {
    if (route.at?.file !== file) {
      return [];
    }

    const { method, path } = routeParts(route.key, FUNCTION_ROUTES_PREFIX);

    return [
      {
        kind: 'route',
        name: route.key,
        title: route.key,
        from: route.at.start,
        to: route.at.end,
        lens: { of: 'route', address: `${method} ${path}`, path }
      }
    ];
  }),
  ...jobs.flatMap((job): SourceMark[] =>
    job.at?.file === file
      ? [
          {
            kind: 'job',
            name: job.name,
            title: job.name,
            from: job.at.start,
            to: job.at.end,
            lens: {
              of: 'job',
              limit:
                job.maxSeconds === undefined
                  ? 'Runs as long as the plan allows'
                  : `Runs up to ${durationLabel(job.maxSeconds)}`,
              saved: job.saved
            }
          }
        ]
      : []
  )
];

/** What the run button says: running, or whether it saves first. */
export const runLabel = (isRunning: boolean, needsSave: boolean): string => {
  if (isRunning) {
    return 'Running…';
  }

  return needsSave ? 'Save & run' : 'Run';
};

/** A place to bring the editor to: a file's line, asked for again whenever `key` changes. */
export type EditorTarget = {
  file: string;
  line: number;
  key: number;
  /** Whether the editor takes the keyboard too — not when the change came from a control the person is still on. */
  focus: boolean;
};

/** Where a line starts and ends in a document, for line numbers that may run past its end. */
export const lineRange = (doc: Text, line: number): { from: number; to: number } =>
  doc.line(Math.min(Math.max(line, 1), doc.lines));

/** A task's limits with its CPU set — or taken out, to run with the default — and the rest as they were. */
export const withCpu = (limits: FunctionAskedLimits | undefined, cpuMs: number | undefined): FunctionAskedLimits => {
  const { cpuMs: _replaced, ...rest } = limits ?? {};

  return cpuMs === undefined ? rest : { cpuMs, ...rest };
};

/**
 * A task's limits with its size set — taken out when it is the one the task would get without asking — and the rest
 * as they were.
 */
export const withSize = (
  limits: FunctionAskedLimits | undefined,
  size: FunctionSize,
  shared: FunctionAskedLimits | undefined
): FunctionAskedLimits => {
  const { size: _replaced, ...rest } = limits ?? {};

  return size === (shared?.size ?? DEFAULT_FUNCTION_ASKED_LIMITS.size) ? rest : { ...rest, size };
};

/** Why the panel cannot write a task's limits for you right now, or nothing when it can. */
export const limitsBlockedBy = (ready: boolean, task: ListedTask): string => {
  if (!ready) {
    return 'Reading the code… You can set the limit in a moment.';
  }

  return task.at ? '' : 'Created by a function call. Set limits: { cpuMs } in the code instead.';
};

/** The task or job written around an offset of a file — the one the cursor is in — or none. */
export const writtenAt = <T extends { at?: SourcePlace }>(entries: readonly T[], file: string, offset: number) =>
  entries.find(entry => entry.at?.file === file && entry.at.start <= offset && offset <= entry.at.end);

/** A job as the panel lists it: what the source declares right now, where, and whether a save has it yet. */
export type ListedJob = Omit<SourceJob, 'at'> & {
  at?: SourcePlace;
  /** In the saved draft too: what the code can start. One only written so far is started once it is saved. */
  saved: boolean;
};

/** The jobs to list: the source's as written — so the list follows the code — or, until it has been read, the last save's. */
export const listedJobs = (source: SourceFunctions | undefined, manifest: FunctionsManifest | null): ListedJob[] => {
  const savedJobs = manifest?.jobs ?? {};
  const saved = Object.entries(savedJobs).map(([name, job]) => ({ name, ...job, saved: true }));
  if (!source?.defined) {
    return saved;
  }

  const read = source.jobs.map(job => ({ ...job, saved: Object.hasOwn(savedJobs, job.name) }));

  return withSaved(source, 'jobs', read, saved, job => job.name);
};

/** How many entries of the source cannot be listed without running it, in one of the sidebar's sections. */
export const unreadableIn = (source: SourceFunctions | undefined, of: Unreadable): number =>
  source?.unreadable.filter(entry => entry.of === of).length ?? 0;

/** A length of time as the panel says it: `45 s`, `20 min`, `1 h 30 min`. */
export const durationLabel = (seconds: number): string => {
  if (seconds < 60) {
    return `${String(Math.round(seconds))} s`;
  }

  const minutes = Math.round(seconds / 60);
  if (minutes < 60) {
    return `${String(minutes)} min`;
  }

  const rest = minutes % 60;

  return `${String(Math.floor(minutes / 60))} h${rest ? ` ${String(rest)} min` : ''}`;
};

/** Who may watch a job besides whoever started it, as a sentence. */
export const watchLabel = (watch: ActionAccess | undefined): string => {
  if (!watch) {
    return 'Only the person who started it';
  }

  if (watch.mode === 'public') {
    return 'Anyone, signed in or not';
  }

  if (watch.mode === 'session') {
    return 'Anyone signed in to the space';
  }

  return `Whoever holds ${watch.permissions.join(', ')}`;
};

/**
 * What can be done to a job as it is now — the Queue's own rules: set aside a job of the functions waiting or running,
 * put back one set aside, stop one not finished, run a finished one again.
 */
export const jobControlsOf = (job: SpaceJob): JobControlAction[] => {
  const controls: JobControlAction[] = [];
  if (job.kind === 'function' && (job.status === 'pending' || job.status === 'running') && !job.pauseRequested) {
    controls.push('pause');
  }

  if (job.status === 'paused') {
    controls.push('resume');
  }

  if (!isTerminalJobStatus(job.status) && !job.cancelRequested) {
    controls.push('cancel');
  }

  if (isTerminalJobStatus(job.status)) {
    controls.push('retry');
  }

  return controls;
};

/**
 * Whether a job failed every attempt and was set aside for somebody to read its runs: resumed once fixed — every
 * attempt again — or cancelled.
 */
export const setAsideAfterFailing = (job: SpaceJob): boolean =>
  job.status === 'paused' && job.attempts >= job.maxAttempts;

/** Whether a job may still move by itself: what the panel keeps reading while it shows one. */
export const isJobMoving = (job: SpaceJob): boolean => job.status === 'pending' || job.status === 'running';
