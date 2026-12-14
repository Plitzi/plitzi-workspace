/**
 * Resolves once `check` holds, looked at each frame, or `false` after `timeoutMs`: what a write to the builder's store
 * leaves there is seen a moment after the write's promise ends, not with it.
 */
export const whenHolds = (check: () => boolean, timeoutMs = 5000): Promise<boolean> =>
  new Promise(resolve => {
    const until = performance.now() + timeoutMs;
    const look = (): void => {
      if (check()) {
        resolve(true);
      } else if (performance.now() > until) {
        resolve(false);
      } else {
        requestAnimationFrame(look);
      }
    };
    look();
  });
