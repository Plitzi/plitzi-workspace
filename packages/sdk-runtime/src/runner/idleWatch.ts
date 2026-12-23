import type { createRunClock } from './runClock';

/** Looks of the watchdog the code's CPU stands still for, waiting on nothing, before it is asked whether it is there. */
export const STILL_LOOKS = 20;

export type IdleWatchOptions = {
  clock: Pick<ReturnType<typeof createRunClock>, 'waitBegins' | 'waitEnds'>;
  /** Resolves once the isolate had a turn and did all it had to: one behind others in the runner answers late. */
  probe: () => Promise<unknown>;
};

/**
 * Tells code that waits on nothing — a promise nobody resolves — from code that is waiting for the runner.
 *
 * Both stand still, asking the platform for nothing, and all of it was taken for the runner's time: the invocation was
 * never over its own, the platform's wait for its answer grew with it, and it held its turn for as long as whoever
 * called stayed. What tells them apart is asking the isolate: one that answers, and still has asked for nothing, waits
 * on its own account. That time is its own from then, to its limit — not stopped at once: code may be waiting to be
 * aborted, and moves when it is.
 */
export const createIdleWatch = ({ clock, probe }: IdleWatchOptions) => {
  let pending = 0;
  let asked = 0;
  let still = 0;
  let probing = false;
  let idle = false;
  /** What its CPU read as it was found idle: the probe is CPU of its own. */
  let idleCpuMs: number | undefined;
  let lastCpuMs = 0;

  const moves = (): void => {
    still = 0;
    if (idle) {
      idle = false;
      clock.waitEnds();
    }
  };

  const ask = async (): Promise<void> => {
    probing = true;
    const before = asked;
    try {
      await probe();
      if (pending === 0 && asked === before) {
        idle = true;
        idleCpuMs = undefined;
        clock.waitBegins();
      }
    } catch {
      // The isolate is gone: its own ending says why.
    } finally {
      probing = false;
      still = 0;
    }
  };

  return {
    /** The code asked something of the platform: heard back once `answered`. */
    asks: (): void => {
      asked++;
      pending++;
      moves();
    },
    answered: (): void => {
      pending--;
    },
    look: (cpuMs: number): void => {
      const stood = cpuMs === (idle ? (idleCpuMs ??= cpuMs) : lastCpuMs);
      lastCpuMs = cpuMs;
      if (pending > 0 || !stood) {
        moves();

        return;
      }

      still++;
      if (!idle && !probing && still >= STILL_LOOKS) {
        void ask();
      }
    }
  };
};
