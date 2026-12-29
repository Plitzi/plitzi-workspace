import type { ActionKvAdapter } from '../types';

/**
 * What a store that does not answer is asked again after, in ms: a light Fibonacci, some five seconds in all, and no
 * more — a store that is gone for good fails the step, never holds it. Long enough for the pause a store comes back
 * from by itself (a stalled disk, a failover's election), which without this failed every run that met it.
 */
export const STORE_WAITS_MS = [100, 100, 200, 300, 500, 800, 1300, 2100] as const;

const PATIENCE_MS = STORE_WAITS_MS.reduce<number>((sum, wait) => sum + wait, 0);

/** Once waited for in vain, how long the store fails at once: an outage costs one wait, not one a command. */
const GIVEN_UP_MS = 60_000;

/** What a driver says of a command that may have reached the store, and whose answer never came. */
const UNANSWERED_CODES: ReadonlySet<string> = new Set(['ECONNRESET', 'ETIMEDOUT', 'EPIPE']);
const UNANSWERED_WORDS = /^(?:command timed out|connection is closed)/i;

/** Never sent: the store was not connected, so asking again cannot do the work twice. */
const neverSent = (error: unknown): boolean =>
  error instanceof Error && 'code' in error && error.code === 'ECONNREFUSED';

const unanswered = (error: unknown): boolean =>
  error instanceof Error &&
  (('code' in error && typeof error.code === 'string' && UNANSWERED_CODES.has(error.code)) ||
    UNANSWERED_WORDS.test(error.message));

/** Waits `ms`, or less when the store says it answers again. */
const pause = async (ms: number, back?: () => Promise<void>): Promise<void> => {
  let timer: NodeJS.Timeout | undefined;
  const waited = new Promise<void>(resolve => {
    timer = setTimeout(resolve, ms);
  });
  await Promise.race(back ? [waited, back()] : [waited]);
  clearTimeout(timer);
};

/** When each store was last waited for in vain, whoever wrapped it. */
const givenUp = new WeakMap<object, number>();

type PatientStore = Partial<ActionKvAdapter> & Pick<ActionKvAdapter, 'back'>;

/**
 * Asks a store again while it does not answer: after each of {@link STORE_WAITS_MS}, or as soon as it says it is back
 * (`back`). `repeatable` says whether the command may run twice: one that may not — a counter's increment, a swap — is
 * asked again only when it was never sent.
 */
const patiently = async <T>(store: PatientStore, repeatable: boolean, command: () => Promise<T>): Promise<T> => {
  const startedAt = Date.now();
  for (let attempt = 0; ; attempt += 1) {
    try {
      const answer = await command();
      givenUp.delete(store);

      return answer;
    } catch (error) {
      const unsent = neverSent(error);
      if (!unsent && !(repeatable && unanswered(error))) {
        throw error;
      }

      const lost = givenUp.get(store);
      if (lost !== undefined && Date.now() - lost < GIVEN_UP_MS) {
        throw error;
      }

      if (attempt >= STORE_WAITS_MS.length || Date.now() - startedAt >= PATIENCE_MS) {
        givenUp.set(store, Date.now());

        throw error;
      }

      await pause(STORE_WAITS_MS[attempt], unsent ? store.back : undefined);
    }
  }
};

/**
 * A store that is asked again while it does not answer, for whoever would fail without it: a run's `kv`, the key that
 * keeps a call from running twice. What does without the store when it is away — a cancel looked for between steps —
 * reads the adapter itself.
 */
export const patientKv = (store: ActionKvAdapter): ActionKvAdapter => ({
  get: key => patiently(store, true, () => store.get(key)),
  set: (key, value, ttlSeconds) => patiently(store, true, () => store.set(key, value, ttlSeconds)),
  delete: key => patiently(store, true, () => store.delete(key)),
  increment: (key, amount, ttlSeconds) => patiently(store, false, () => store.increment(key, amount, ttlSeconds)),
  swap: (key, expected, next, ttlSeconds) => patiently(store, false, () => store.swap(key, expected, next, ttlSeconds))
});

/** {@link patientKv}'s `swap` alone, for a holder of part of a store (`RunKeyStore`). */
export const patientSwap =
  (store: Pick<ActionKvAdapter, 'swap' | 'back'>): ActionKvAdapter['swap'] =>
  (key, expected, next, ttlSeconds) =>
    patiently(store, false, () => store.swap(key, expected, next, ttlSeconds));
