import { createContext } from 'react';

/** The Activity panel's id among the sidebar's panels. */
export const ACTIVITY_PANEL_ID = 'activity';

/** Whether the address the builder opened at asks for the Activity panel (`?panel=activity`), as a link to it does. */
export const activityAsked = (search: string): boolean =>
  new URLSearchParams(search).get('panel') === ACTIVITY_PANEL_ID;

export type ActivityPanelContextValue = {
  /** How many times the panel has been asked to open: what the sidebar answers each time it moves. */
  openRequests: number;
  /** Opens the Activity panel from anywhere in the builder, the header included — which sits outside the sidebar. */
  openActivity: () => void;
};

const ActivityPanelContext = createContext<ActivityPanelContextValue>({
  openRequests: 0,
  openActivity: () => undefined
});
ActivityPanelContext.displayName = 'ActivityPanelContext';

export default ActivityPanelContext;
