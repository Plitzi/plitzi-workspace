import { createContext } from 'react';

/**
 * What another panel asked the Activity to show: the changes since a moment — to one element (`entityId`), or to all of
 * the draft — and the words its banner says them with (`label`: `Changes to “Hero” since the comment`).
 */
export type ActivityFocus = { entityId?: string; since: number; label: string; count: number };

export type ActivityFocusContextValue = {
  focus?: ActivityFocus;
  /** Narrows the Activity to the changes since a moment — each request answered, the same one again too. */
  focusOn: (target: Omit<ActivityFocus, 'count'>) => void;
};

const ActivityFocusContext = createContext<ActivityFocusContextValue>({ focusOn: () => undefined });
ActivityFocusContext.displayName = 'ActivityFocusContext';

export default ActivityFocusContext;
