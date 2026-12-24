import type { AgentDoing } from '@plitzi/sdk-shared';

/** How long a collaborator whose socket closed may take to come back before "left" is said. */
export const LEFT_GRACE_MS = 10_000;

/** How long an agent may read before that is said: one that came to write reads first, and is said once, as writing. */
export const READING_SAID_AFTER_MS = 2_500;

/** What is said of a collaborator: a person joins and leaves; an agent is said by what it does. */
export type PresenceAnnouncement = 'joined' | 'left' | AgentDoing | 'stoppedReading' | 'stoppedEditing';

type Present = { instanceId: string; agent?: { doing?: AgentDoing } };

/**
 * Which presence changes are worth saying. A collaborator is a builder instance — one tab — and every instance that
 * reconnects announces itself again: a deploy, a server that restarted or a laptop that woke closed every socket at
 * once, and each one that came back was "joined" for people it never left (yourself in another tab, as "admin joined").
 * An instance this builder already knows is never new; one that leaves is said to have left only if it is not back
 * within {@link LEFT_GRACE_MS}, and once said, its return is a join again.
 *
 * An agent is said by what it does: that it reads, once it has read a while without writing, and that it edits, at its
 * first write. Each once while it is here — it goes from one to the other at every task — and as it goes, the most it did.
 */
export const createPresenceAnnouncer = <C extends Present>(
  announce: (collaborator: C, announcement: PresenceAnnouncement) => void,
  graceMs = LEFT_GRACE_MS
) => {
  const known = new Set<string>();
  const leaving = new Map<string, ReturnType<typeof setTimeout>>();
  /** The most each agent is known to have done here, said or seen on arriving. */
  const did = new Map<string, AgentDoing>();
  const reading = new Map<string, ReturnType<typeof setTimeout>>();

  const stay = (instanceId: string) => {
    clearTimeout(leaving.get(instanceId));
    leaving.delete(instanceId);
  };

  const readingSaid = (instanceId: string) => {
    clearTimeout(reading.get(instanceId));
    reading.delete(instanceId);
  };

  const agentDoes = (collaborator: C, doing: AgentDoing) => {
    const { instanceId } = collaborator;
    if (doing === 'editing' && did.get(instanceId) !== 'editing') {
      readingSaid(instanceId);
      did.set(instanceId, 'editing');
      announce(collaborator, 'editing');
    } else if (doing === 'reading' && !did.has(instanceId) && !reading.has(instanceId)) {
      reading.set(
        instanceId,
        setTimeout(() => {
          reading.delete(instanceId);
          did.set(instanceId, 'reading');
          announce(collaborator, 'reading');
        }, READING_SAID_AFTER_MS)
      );
    }
  };

  const left = (collaborator: C) => {
    const { instanceId, agent } = collaborator;
    const most = did.get(instanceId);
    leaving.delete(instanceId);
    known.delete(instanceId);
    did.delete(instanceId);
    readingSaid(instanceId);
    if (!agent?.doing) {
      announce(collaborator, 'left');
    } else if (most !== undefined) {
      announce(collaborator, most === 'editing' ? 'stoppedEditing' : 'stoppedReading');
    }
  };

  return {
    /** The server's snapshot on (re)connecting: who is here, none of it news. */
    present: (collaborators: C[]) => {
      for (const { instanceId, agent } of collaborators) {
        stay(instanceId);
        known.add(instanceId);
        if (agent?.doing && did.get(instanceId) !== 'editing') {
          readingSaid(instanceId);
          did.set(instanceId, agent.doing);
        }
      }
    },
    /** Someone here: arriving, back again, or an agent that went from reading to writing. */
    connected: (collaborator: C) => {
      const { instanceId, agent } = collaborator;
      const isNew = !known.has(instanceId);
      stay(instanceId);
      known.add(instanceId);
      if (agent?.doing) {
        agentDoes(collaborator, agent.doing);
      } else if (isNew) {
        announce(collaborator, 'joined');
      }
    },
    disconnected: (collaborator: C) => {
      if (!known.has(collaborator.instanceId) || leaving.has(collaborator.instanceId)) {
        return;
      }

      leaving.set(
        collaborator.instanceId,
        setTimeout(() => left(collaborator), graceMs)
      );
    },
    dispose: () => {
      for (const timer of [...leaving.values(), ...reading.values()]) {
        clearTimeout(timer);
      }

      leaving.clear();
      reading.clear();
    }
  };
};
