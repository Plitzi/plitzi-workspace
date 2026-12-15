import { useSyncExternalStore } from 'react';

/**
 * A finger covers what it points at: on a coarse pointer a handle reaches further than it is drawn — drawn as large
 * as reached, sixteen pixels a side, the handles of a small object covered it.
 */
const COARSE = '(pointer: coarse)';

const subscribe = (onChange: () => void): (() => void) => {
  const query = window.matchMedia(COARSE);
  query.addEventListener('change', onChange);

  return () => query.removeEventListener('change', onChange);
};

const isCoarse = (): boolean => window.matchMedia(COARSE).matches;

/**
 * How large a handle is drawn on screen (`handle`), and how far around it a press takes it (`reach`), by the pointer
 * the person uses: a mouse's 8px both, a finger's 10px drawn and 24px reached.
 */
const usePointerReach = (): { handle: number; reach: number } =>
  useSyncExternalStore(subscribe, isCoarse, () => false) ? { handle: 10, reach: 24 } : { handle: 8, reach: 8 };

export default usePointerReach;
