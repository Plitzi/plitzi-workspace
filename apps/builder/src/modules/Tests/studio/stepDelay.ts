/**
 * The pause between two steps of a play, in milliseconds, until the person sets their own: long enough to see each one
 * work on the page, short enough not to wait for it.
 */
export const STEP_DELAY_MS = 250;

/** A pause asked for as the person wrote it: a number of milliseconds, none below 0 — anything else is the default. */
export const stepDelayOf = (ms: unknown): number =>
  typeof ms === 'number' && Number.isFinite(ms) ? Math.max(0, Math.round(ms)) : STEP_DELAY_MS;

/**
 * The pause before a step — the first is played at once — read as the play reaches it, so a change applies mid-play. A
 * play stopped does not wait it out.
 */
export const pauseBefore = (delay: { current: number }, index: number, signal: AbortSignal): Promise<void> =>
  index > 0 && delay.current > 0 && !signal.aborted
    ? new Promise(resolve => {
        const done = () => {
          clearTimeout(timer);
          signal.removeEventListener('abort', done);
          resolve();
        };
        const timer = setTimeout(done, delay.current);
        signal.addEventListener('abort', done);
      })
    : Promise.resolve();
