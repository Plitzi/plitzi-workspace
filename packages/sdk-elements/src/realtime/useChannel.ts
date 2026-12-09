import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  REVOKED_TYPE,
  isValidTopic,
  jobOfTopic,
  matchChannel,
  realtimeClientFor,
  trackPresence
} from '@plitzi/sdk-shared/realtime';
import { useServerCredential } from '@plitzi/sdk-shared/server';
import { useCommonStore } from '@plitzi/sdk-shared/store';

import type { RealtimeMessage, RealtimePublishOptions } from '@plitzi/sdk-shared';
import type { PresenceTracker, RealtimeMember } from '@plitzi/sdk-shared/realtime';

export type UseChannelOptions = {
  /**
   * What opens a topic of a `grant: true` channel: the grant a flow's `realtime.grant` answered this visitor. Without
   * it such a topic is refused. A new one — the page asked its action again — reconnects with it.
   */
  grant?: string;
  /** What this page announces to the channel's members — a name, a colour. Announced again when it changes. */
  presence?: unknown;
  /** Each message, as it arrives. Read through a ref: a new function each render does not reconnect anything. */
  onMessage?: (message: RealtimeMessage) => void;
  /** Somebody who came after this page, once they said who they are — read through a ref, as `onMessage` is. */
  onJoin?: (member: RealtimeMember) => void;
  /** Somebody who went, as they last said they were. */
  onLeave?: (member: RealtimeMember) => void;
};

export type ChannelHandle = {
  connected: boolean;
  /** This page's name on the channel — the `from` of what it sends. */
  me: string | undefined;
  members: RealtimeMember[];
  /**
   * What a `retain: true` channel keeps, by type: the latest data the server said of each — there as the page joins,
   * and changed as it is said again. Empty on any other channel.
   */
  retained: Record<string, unknown>;
  /** Heard by every other page on the topic — and by this one too with `{ echo: true }`, once the server took it. */
  publish: (type: string, data: unknown, options?: RealtimePublishOptions) => Promise<boolean>;
  setPresence: (state: unknown) => void;
};

/**
 * What is kept with `message` taken in: the newer of a type holds — a message heard live and then handed again as the
 * page joined arrives twice, in either order — and `null` forgets the type.
 */
const keptWith = (kept: Record<string, RealtimeMessage>, message: RealtimeMessage): Record<string, RealtimeMessage> => {
  if (Object.hasOwn(kept, message.type) && kept[message.type].at > message.at) {
    return kept;
  }

  const others = Object.fromEntries(Object.entries(kept).filter(([type]) => type !== message.type));

  return message.data === null ? others : { ...others, [message.type]: message };
};

/**
 * A realtime channel, for a component: what the `channel` element is built on, and what a plugin that has to move at
 * the speed of a cursor reads directly.
 *
 * Messages arrive through `onMessage` rather than as state, so a canvas redrawing sixty cursors a second does not
 * re-render the component sixty times a second — all but what a `retain: true` channel keeps, which is state
 * (`retained`): a page that joins hears each kept message as if it had just been said. Closed — no connection, no members — where the page has no server to
 * connect to (the builder, an embed), and on the server.
 */
const useChannel = (
  asked: string | undefined,
  { grant, presence, onMessage, onJoin, onLeave }: UseChannelOptions = {}
): ChannelHandle => {
  const [channels] = useCommonStore('schema.settings.channels');
  /**
   * Only a topic the server would let in is opened. One written from data that has not arrived yet — `room:` while the
   * provider loads, or its template still as text — is refused by the server, request and console error included, on
   * every load: it is waited for instead, and opened once it names one. The same `matchChannel` the server decides by —
   * and a job's topic (`$job:<id>`), which is the platform's, not one a space declares.
   */
  const topic =
    asked && (jobOfTopic(asked) !== undefined || (channels ? matchChannel(asked, channels) : isValidTopic(asked)))
      ? asked
      : undefined;
  const [endpoint] = useCommonStore('realtime.endpoint');
  const [transport] = useCommonStore('realtime.transport');
  const credential = useServerCredential();
  const client = useMemo(
    () => (endpoint && typeof window !== 'undefined' ? realtimeClientFor(endpoint, transport, credential) : undefined),
    [endpoint, transport, credential]
  );
  const [connected, setConnected] = useState(false);
  const [members, setMembers] = useState<RealtimeMember[]>([]);
  const [kept, setKept] = useState<Record<string, RealtimeMessage>>({});
  const tracker = useRef<PresenceTracker | undefined>(undefined);
  const listeners = useRef({ onMessage, onJoin, onLeave });
  useEffect(() => {
    listeners.current = { onMessage, onJoin, onLeave };
  });

  /**
   * Given before the subscription below, so the connection that includes the topic already carries it. Only ever
   * given, never taken back: a canvas and a `channel` element on one topic share it, and one of them re-rendering
   * must not take the other's away. The client forgets it with the topic's last listener.
   */
  useEffect(() => {
    if (client && topic && grant) {
      client.grant(topic, grant);
    }
  }, [client, topic, grant]);

  useEffect(() => {
    if (!client || !topic) {
      return undefined;
    }

    const current = trackPresence(client, topic, {
      onChange: setMembers,
      onMessage: message => {
        if (message.type === REVOKED_TYPE && message.from === 'server') {
          setConnected(false);
        }

        if (message.retained === true && message.from === 'server') {
          setKept(previous => keptWith(previous, message));
        }

        listeners.current.onMessage?.(message);
      },
      onArrive: member => listeners.current.onJoin?.(member),
      onDepart: member => listeners.current.onLeave?.(member)
    });
    tracker.current = current;
    // Connected is open AND let in: a topic the server refused — or let go of — is not connected, however open the rest is.
    setConnected(client.status === 'open' && !client.refusal(topic));
    const stopStatus = client.onStatus(status => setConnected(status === 'open' && !client.refusal(topic)));

    return () => {
      stopStatus();
      current.stop();
      tracker.current = undefined;
      setMembers([]);
      setKept({});
      setConnected(false);
    };
  }, [client, topic]);

  // Compared as JSON: a presence written as a template is a new object on every render with the same meaning.
  const announced = presence === undefined ? undefined : JSON.stringify(presence);
  useEffect(() => {
    if (announced !== undefined) {
      tracker.current?.set(JSON.parse(announced) as unknown);
    }
  }, [announced, client, topic]);

  const publish = useCallback(
    (type: string, data: unknown, options?: RealtimePublishOptions) =>
      client && topic ? client.publish(topic, type, data, options) : Promise.resolve(false),
    [client, topic]
  );
  const setPresence = useCallback((state: unknown) => tracker.current?.set(state), []);
  const retained = useMemo(
    () => Object.fromEntries(Object.entries(kept).map(([type, message]) => [type, message.data])),
    [kept]
  );

  return { connected, me: connected ? client?.me : undefined, members, retained, publish, setPresence };
};

export default useChannel;
