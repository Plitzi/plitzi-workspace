import { createContext } from 'react';

import type {
  RTCallback,
  RTEvent,
  RTMessageManagedClient,
  RTMessageManagedServer
} from '@plitzi/sdk-shared/websockets';

export type BuilderSubscriptionsContextValue = {
  includeSubscriptions: boolean;
  supportRealTime: boolean;
  subscriptionsPush: (data: RTMessageManagedClient) => void;
  // `subscriberId` namespaces the slot: several listeners of the same event (one per collaborator) have to
  // coexist, and without it each registration replaced the previous one.
  subscriptionsRegisterCallback: <E extends RTEvent>(type: E, callback: RTCallback<E>, subscriberId?: string) => void;
  subscriptionsUnregisterCallback: (type: RTEvent, subscriberId?: string) => void;
  /**
   * Hands a message to this builder's listeners as if the socket had: what this builder plays itself of a collaborator
   * — an agent's cursor over the change it is shown making — drawn by the same hands as everything they send.
   */
  subscriptionsDeliver: (message: RTMessageManagedServer) => void;
};

const builderSubscriptionsContextDefaultValue = {
  includeSubscriptions: true,
  supportRealTime: true,
  subscriptionsPush: () => {},
  subscriptionsRegisterCallback: () => {},
  subscriptionsUnregisterCallback: () => {},
  subscriptionsDeliver: () => {}
} as BuilderSubscriptionsContextValue;

const BuilderSubscriptionsContext = createContext(builderSubscriptionsContextDefaultValue);
BuilderSubscriptionsContext.displayName = 'BuilderSubscriptionsContext';

export default BuilderSubscriptionsContext;
