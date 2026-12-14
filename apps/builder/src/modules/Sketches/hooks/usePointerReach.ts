import { useSyncExternalStore } from 'react';

/** A finger covers what it points at: on a coarse pointer the handles are drawn larger (Pizarra's `reach.ts`). */
const COARSE = '(pointer: coarse)';

const subscribe = (onChange: () => void): (() => void) => {
  const query = window.matchMedia(COARSE);
  query.addEventListener('change', onChange);

  return () => query.removeEventListener('change', onChange);
};

const isCoarse = (): boolean => window.matchMedia(COARSE).matches;

/** How large a handle is drawn on screen, by the pointer the person uses: a mouse's 8px, a finger's 16. */
const usePointerReach = (): { handle: number } => ({
  handle: useSyncExternalStore(subscribe, isCoarse, () => false) ? 16 : 8
});

export default usePointerReach;
