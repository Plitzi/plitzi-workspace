import { createContext } from 'react';

/** Reads the Activity panel again: what a row calls once it changed the space itself (a restore). */
const ActivityRefreshContext = createContext<() => void>(() => undefined);
ActivityRefreshContext.displayName = 'ActivityRefreshContext';

export default ActivityRefreshContext;
