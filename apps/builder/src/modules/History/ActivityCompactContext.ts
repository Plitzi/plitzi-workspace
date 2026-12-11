import { createContext } from 'react';

/** Whether the Activity shows each row on one line: who, from where and what, its details behind a click. */
const ActivityCompactContext = createContext(false);
ActivityCompactContext.displayName = 'ActivityCompactContext';

export default ActivityCompactContext;
