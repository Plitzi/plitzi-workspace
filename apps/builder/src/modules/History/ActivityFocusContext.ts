import { createContext } from 'react';

/** What another panel asked the Activity to show: the changes to one element since a moment, by its label. */
export type ActivityFocus = { entityId: string; since: number; label: string; count: number };

export type ActivityFocusContextValue = {
  focus?: ActivityFocus;
  /** Narrows the Activity to an element's changes since a moment — each request answered, the same one again too. */
  focusOn: (target: Omit<ActivityFocus, 'count'>) => void;
};

const ActivityFocusContext = createContext<ActivityFocusContextValue>({ focusOn: () => undefined });
ActivityFocusContext.displayName = 'ActivityFocusContext';

export default ActivityFocusContext;
