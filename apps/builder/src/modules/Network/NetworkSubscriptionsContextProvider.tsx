import { use, useCallback, useEffect, useMemo, useRef } from 'react';

import { authFailureFromResponse } from '@plitzi/sdk-shared/auth';
import { workingPlaceOf } from '@plitzi/sdk-shared/branches';
import { isRTEvent, RTEvent } from '@plitzi/sdk-shared/websockets';
import WorkingPlaceContext from '@pmodules/App/WorkingPlaceContext';
import useCollaborators from '@pmodules/Collaboration/hooks/useCollaborators';
import BuilderCredentialContext from '@pmodules/Network/contexts/BuilderCredentialContext';
import BuilderSubscriptionsContext from '@pmodules/Network/contexts/BuilderSubscriptionsContext';
import { renewedCredential } from '@pmodules/Network/helpers/renewedCredential';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useWebsocket from '@pmodules/Network/hooks/useWebsocket';

import type { RTCallback, RTMessageManagedServer } from '@plitzi/sdk-shared/websockets';
import type { ReactNode } from 'react';

export type NetworkSubscriptionsContextProviderProps = {
  children: ReactNode;
  includeSubscriptions?: boolean;
  includeRealTime?: boolean;
};

/**
 * The realtime transport: one socket, and the fan-out of its messages to whoever registered for them. What the
 * messages MEAN belongs to the Collaboration module.
 */
const NetworkSubscriptionsContextProvider = ({
  children,
  includeRealTime = true,
  includeSubscriptions = true
}: NetworkSubscriptionsContextProviderProps) => {
  // A plain map, not state: registering a listener is not a render input, and several listeners per event
  // (one collaborator area each) have to coexist without re-rendering the tree that holds them.
  const callbacksRef = useRef(new Map<RTEvent, Map<string, RTCallback>>());
  const { webKey, instanceId, server, environment } = useBuilderNetwork();
  const credential = use(BuilderCredentialContext);
  // The credential the socket was last opened with: the one a refusal of its session names.
  const opened = useRef('');

  const registerCallback = useCallback(
    <E extends RTEvent>(type: E, callback: RTCallback<E>, subscriberId: string = instanceId) => {
      const callbacks = callbacksRef.current.get(type) ?? new Map<string, RTCallback>();
      // Kept under its own event and only ever called with that event's payload (`processMessage`), which a map of
      // every event's listeners cannot say: a listener of one event is not a listener of all of them.
      callbacks.set(subscriberId, callback as unknown as RTCallback);
      callbacksRef.current.set(type, callbacks);
    },
    [instanceId]
  );

  const unregisterCallback = useCallback(
    (type: RTEvent, subscriberId: string = instanceId) => {
      callbacksRef.current.get(type)?.delete(subscriberId);
    },
    [instanceId]
  );

  const { resetCollaborators } = useCollaborators({
    enabled: includeSubscriptions,
    instanceId,
    registerCallback,
    unregisterCallback
  });

  const processMessage = useCallback(
    (data: RTMessageManagedServer) => {
      if (data.type === RTEvent.INIT) {
        resetCollaborators(data.payload.collaborators);

        return;
      }

      if (!isRTEvent(data.type)) {
        // Invalid Packet
        return;
      }

      const callbacks = callbacksRef.current.get(data.type);
      if (!callbacks || !data.payload || data.payload.instanceId === instanceId) {
        return;
      }

      callbacks.forEach(callback => callback(data.payload));
    },
    [instanceId, resetCollaborators]
  );

  const url = useCallback(() => {
    opened.current = credential.current;

    // Where it works joins the room — the environment and, apart, the branch: who edits a branch is no collaborator of
    // the draft's, nor of another branch's.
    const place = workingPlaceOf(environment);
    const where = new URLSearchParams({
      environment: place.environment,
      ...(place.branch ? { branch: place.branch } : {})
    });

    return `${server.websocketServer}?instanceId=${instanceId}&token=${webKey}&userToken=${opened.current}&${where.toString()}`;
  }, [credential, environment, instanceId, server.websocketServer, webKey]);

  const onSessionRefused = useCallback(
    async (reason: string) =>
      (await renewedCredential(credential, opened.current, {
        reason: authFailureFromResponse(401, { reason }) ?? 'expired',
        url: server.websocketServer
      })) !== undefined,
    [credential, server.websocketServer]
  );

  const { push } = useWebsocket({
    isBinary: true,
    url,
    protocols: ['realtime-ws'],
    processMessage,
    connectMode: includeRealTime ? 'auto' : 'manual',
    onSessionRefused
  });

  // Leaving for another place of the space — the draft, a branch, another environment — said to the room first: it is
  // told where this builder went, and whoever follows it goes along (`MOVE`).
  const { onLeave } = use(WorkingPlaceContext);
  useEffect(() => onLeave(to => push({ type: RTEvent.MOVE, payload: { to } })), [onLeave, push]);

  const subscriptionsValue = useMemo(
    () => ({
      includeSubscriptions,
      supportRealTime: includeRealTime,
      subscriptionsPush: push,
      subscriptionsRegisterCallback: registerCallback,
      subscriptionsUnregisterCallback: unregisterCallback,
      subscriptionsDeliver: processMessage
    }),
    [includeSubscriptions, includeRealTime, push, registerCallback, unregisterCallback, processMessage]
  );

  return <BuilderSubscriptionsContext value={subscriptionsValue}>{children}</BuilderSubscriptionsContext>;
};

export default NetworkSubscriptionsContextProvider;
