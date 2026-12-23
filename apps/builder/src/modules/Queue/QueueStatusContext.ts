import { createContext } from 'react';

/** Whether something is being saved. */
export type QueueStatusContextValue = boolean;

const QueueStatusContext = createContext<QueueStatusContextValue>(false);
QueueStatusContext.displayName = 'QueueStatusContext';

export default QueueStatusContext;
