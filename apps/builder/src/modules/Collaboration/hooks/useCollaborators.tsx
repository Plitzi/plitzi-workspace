import { useToast } from '@plitzi/plitzi-ui/Toast';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useBuilderStoreSetter } from '@plitzi/sdk-shared/store';
import { RTEvent } from '@plitzi/sdk-shared/websockets';
import { collaboratorTitle } from '@pmodules/Collaboration/CollaborationHelper';
import { createPresenceAnnouncer } from '@pmodules/Collaboration/helpers/presenceAnnouncer';

import type { SubscriptionCollaborator } from '@plitzi/sdk-shared';
import type { PresenceAnnouncement } from '@pmodules/Collaboration/helpers/presenceAnnouncer';
import type { BuilderSubscriptionsContextValue } from '@pmodules/Network/contexts/BuilderSubscriptionsContext';

export type UseCollaboratorsProps = {
  enabled?: boolean;
  instanceId: string;
  registerCallback: BuilderSubscriptionsContextValue['subscriptionsRegisterCallback'];
  unregisterCallback: BuilderSubscriptionsContextValue['subscriptionsUnregisterCallback'];
};

const COLLABORATORS_PATH = 'collaboration.collaborators';

const SAID: Record<PresenceAnnouncement, string> = {
  joined: 'joined',
  left: 'left',
  reading: 'is reading this space',
  editing: 'is editing this space',
  stoppedReading: 'stopped reading',
  stoppedEditing: 'stopped editing'
};

/**
 * Keeps `collaboration.collaborators` in sync with the connection: the INIT snapshot plus the join/leave events, and
 * says who joined or left — never a reconnection (`createPresenceAnnouncer`).
 * It writes to the store and reads nothing back, so presence changes never re-render the transport that carries
 * them — and every surface that wants presence reads the store instead of being handed it.
 */
const useCollaborators = ({
  enabled = true,
  instanceId,
  registerCallback,
  unregisterCallback
}: UseCollaboratorsProps) => {
  const { addToast } = useToast();
  const setState = useBuilderStoreSetter();
  const announceRef = useRef<(collaborator: SubscriptionCollaborator, announcement: PresenceAnnouncement) => void>(
    () => undefined
  );
  // Who this builder is, as the server's snapshot — this instance in it too — says.
  const viewerRef = useRef<number>(undefined);
  // One for the builder's life: who it already knows outlives every reconnection, which is what tells a return from a
  // join.
  const [announcer] = useState(() =>
    createPresenceAnnouncer<SubscriptionCollaborator>((collaborator, announcement) =>
      announceRef.current(collaborator, announcement)
    )
  );

  useEffect(() => {
    announceRef.current = (collaborator, announcement) => {
      // Another tab of one's own is not somebody arriving; an agent of one's own is — it works on its own.
      if (!collaborator.agent && collaborator.user.id !== undefined && collaborator.user.id === viewerRef.current) {
        return;
      }

      addToast(
        <div>
          <b>{collaboratorTitle(collaborator)}</b> {SAID[announcement]}
        </div>,
        { appeareance: 'info', autoDismiss: true, placement: 'top-right' }
      );
    };
  }, [addToast]);

  useEffect(() => () => announcer.dispose(), [announcer]);

  // The snapshot is authoritative and arrives again on every reconnect, so it replaces the list even when it is
  // empty — keeping the previous one left ghost collaborators on screen.
  const resetCollaborators = useCallback(
    (incoming: SubscriptionCollaborator[]) => {
      const others = incoming.filter(collaborator => collaborator.instanceId !== instanceId);
      viewerRef.current =
        incoming.find(collaborator => collaborator.instanceId === instanceId)?.user.id ?? viewerRef.current;
      announcer.present(others);
      setState(COLLABORATORS_PATH, others);
    },
    [announcer, instanceId, setState]
  );

  useEffect(() => {
    if (!enabled) {
      return;
    }

    registerCallback(RTEvent.COLLABORATOR_CONNECTED, (payload: SubscriptionCollaborator) => {
      announcer.connected(payload);
      // Keyed by instanceId: a collaborator that reconnects (or lands on another node), or an agent that went from
      // reading to writing, announces itself again and takes the place it had instead of showing up twice.
      setState(COLLABORATORS_PATH, state =>
        state.some(item => item.instanceId === payload.instanceId)
          ? state.map(item => (item.instanceId === payload.instanceId ? payload : item))
          : [...state, payload]
      );
    });

    registerCallback(RTEvent.COLLABORATOR_DISCONNECTED, (payload: SubscriptionCollaborator) => {
      announcer.disconnected(payload);
      setState(COLLABORATORS_PATH, state => state.filter(item => item.instanceId !== payload.instanceId));
    });

    return () => {
      unregisterCallback(RTEvent.COLLABORATOR_CONNECTED);
      unregisterCallback(RTEvent.COLLABORATOR_DISCONNECTED);
    };
  }, [announcer, enabled, registerCallback, setState, unregisterCallback]);

  return { resetCollaborators };
};

export default useCollaborators;
