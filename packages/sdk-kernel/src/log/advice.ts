import type { ServerAdvice } from '@plitzi/sdk-shared/project';

/**
 * What this process said is worth changing (`serverLog.advise`), each thing once with how often it was met: what a
 * project's server shows in its terminal and answers at `/health` while developing. Process-wide, as the log is.
 */

/** What is said of one thing: its code, what it is about where a code is met on several, and what to change. */
export type Advice = Pick<ServerAdvice, 'code' | 'message' | 'at' | 'fix' | 'file'> & {
  /** What it is about, when one code is met on several things: a directive and an address. */
  subject?: string;
};

/** Said again in the log only after this long: what is met on every page would say one thing to everybody. */
const SAY_AGAIN_MS = 60 * 60 * 1000;
/** Of the things never met before, how many a minute are said: some are told by whoever posts one (a browser's report). */
const MAX_NEW_PER_MINUTE = 100;
const MAX_KEPT = 1000;

const kept = new Map<string, ServerAdvice & { saidAt: number }>();
const listeners = new Set<(advice: ServerAdvice[]) => void>();
let minute = { startedAt: 0, count: 0 };

/** Everything met so far, in the order it was first met. */
export const readAdvice = (): ServerAdvice[] => [...kept.values()].map(({ saidAt: _saidAt, ...advice }) => advice);

/** Told of the whole list each time it changes; answers what stops it. */
export const onAdvice = (listener: (advice: ServerAdvice[]) => void): (() => void) => {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};

/** Forgets everything met: a project's server starting, in a process that served another before it. */
export const forgetAdvice = (): void => {
  kept.clear();
  minute = { startedAt: 0, count: 0 };
};

/** Keeps `advice`, and says whether the log should say it now. */
export const keepAdvice = ({ subject = '', ...advice }: Advice): boolean => {
  const now = Date.now();
  const key = `${advice.code}|${subject}`;
  const before = kept.get(key);
  const due = before === undefined || now - before.saidAt >= SAY_AGAIN_MS;
  if (due) {
    minute = now - minute.startedAt >= 60_000 ? { startedAt: now, count: 1 } : { ...minute, count: minute.count + 1 };
  }

  const say = due && minute.count <= MAX_NEW_PER_MINUTE;
  // Bounded, and once full it keeps what it has: past it a thing is said, never kept.
  if (before !== undefined || (say && kept.size < MAX_KEPT)) {
    // Where it was met stays said: a browser names the script one time and leaves it out the next.
    const at = advice.at ?? before?.at;
    kept.set(key, {
      ...advice,
      ...(at === undefined ? {} : { at }),
      times: (before?.times ?? 0) + 1,
      lastAt: new Date(now).toISOString(),
      saidAt: say || before === undefined ? now : before.saidAt
    });
    listeners.forEach(listener => listener(readAdvice()));
  }

  return say;
};
