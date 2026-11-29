import { createContext } from 'react';

export type ViewNavContextValue = {
  /** The section open now. */
  openId: string;
  /** Opens another section of the same view — a link from one subject to the next, the way the menu does it. */
  open: (id: string) => void;
};

const ViewNavContext = createContext<ViewNavContextValue>({ openId: '', open: () => undefined });
ViewNavContext.displayName = 'ViewNavContext';

export default ViewNavContext;
