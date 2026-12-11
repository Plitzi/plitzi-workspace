import { useCallback, useMemo, useState } from 'react';

import ActivityPanelContext from './ActivityPanelContext';

import type { ReactNode } from 'react';

export type ActivityPanelProviderProps = { children: ReactNode };

/** Carries a request to open the Activity panel from where it is made to the sidebar that shows it. */
const ActivityPanelProvider = ({ children }: ActivityPanelProviderProps) => {
  const [openRequests, setOpenRequests] = useState(0);

  const openActivity = useCallback(() => setOpenRequests(count => count + 1), []);

  const value = useMemo(() => ({ openRequests, openActivity }), [openActivity, openRequests]);

  return <ActivityPanelContext value={value}>{children}</ActivityPanelContext>;
};

export default ActivityPanelProvider;
