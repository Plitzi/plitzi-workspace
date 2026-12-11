import { useCallback, useMemo, useState } from 'react';

import ActivityFocusContext from '../../ActivityFocusContext';

import type { ActivityFocus, ActivityFocusContextValue } from '../../ActivityFocusContext';
import type { ReactNode } from 'react';

export type ActivityFocusProviderProps = { children: ReactNode };

/** Where a panel — a comment thread — asks the Activity for what changed on an element since a moment. */
const ActivityFocusProvider = ({ children }: ActivityFocusProviderProps) => {
  const [focus, setFocus] = useState<ActivityFocus | undefined>();

  const focusOn = useCallback(
    (target: Omit<ActivityFocus, 'count'>) => setFocus(previous => ({ ...target, count: (previous?.count ?? 0) + 1 })),
    []
  );

  const value = useMemo<ActivityFocusContextValue>(() => ({ ...(focus ? { focus } : {}), focusOn }), [focus, focusOn]);

  return <ActivityFocusContext value={value}>{children}</ActivityFocusContext>;
};

export default ActivityFocusProvider;
