import { createContext } from 'react';

export type QueueHealthContextValue = {
  /** Plitzi does not answer: what was changed is kept in this tab, and sent again until it does. */
  stalled: boolean;
  /** How many times this builder's writes crossed somebody else's: each is to be settled by what is saved. */
  crossings: number;
  /** Waits for what was made here to be stored: false when it is still not, some seconds later. */
  whenSaved: () => Promise<boolean>;
};

const QueueHealthContext = createContext<QueueHealthContextValue>({
  stalled: false,
  crossings: 0,
  whenSaved: () => Promise.resolve(true)
});
QueueHealthContext.displayName = 'QueueHealthContext';

export default QueueHealthContext;

/** Said where a version was to be made of a draft that does not hold the last changes yet. */
export const NOT_SAVED_YET =
  'Your last changes are not saved yet, because Plitzi is not answering. They are kept in this tab: try again once they are saved.';
