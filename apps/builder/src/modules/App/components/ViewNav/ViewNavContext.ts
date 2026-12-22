import { createContext } from 'react';

export type ViewNavContextValue = {
  /** The section open now. */
  openId: string;
  /** Opens another section of the same view — a link from one subject to the next, the way the menu does it. */
  open: (id: string) => void;
  /**
   * What the open section's own entry does while a form of it is open: goes back to its list, as the form's Back does.
   * Answers what takes it away.
   */
  onOpenAgain: (back: () => void) => () => void;
};

const ViewNavContext = createContext<ViewNavContextValue>({
  openId: '',
  open: () => undefined,
  onOpenAgain: () => () => undefined
});
ViewNavContext.displayName = 'ViewNavContext';

export default ViewNavContext;
