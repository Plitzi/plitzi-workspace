import { MAINTENANCE_CLOSE_CODE, REVOKED_TYPE } from './topics';
import { pConsole } from '../devTools/utils/PlitziConsole';
import { maintenanceAnswered, reportSpaceMaintenance } from '../maintenance';
import { withServerCredential } from '../server/credential';

import type { LogRealtime, LogType } from '../types/DevToolsTypes';
import type { RealtimeMessage, RealtimePublishOptions, RealtimeTransport } from '../types/RealtimeTypes';

export type RealtimeStatus = 'idle' | 'connecting' | 'open' | 'closed';

type MessageListener = (message: RealtimeMessage) => void;
type StatusListener = (status: RealtimeStatus) => void;

export type RealtimeClient = {
  /** Listens to a topic; the page's one connection is reopened to include it. Returns what stops listening. */
  subscribe: (topic: string, listener: MessageListener) => () => void;
  /**
   * What opens a topic of a `grant: true` channel: the grant a flow's `realtime.grant` answered. Sent whenever the
   * connection opens for as long as the topic is listened to — a grant is only asked for at the door, so a new one
   * reopens nothing the server already let in. `undefined` forgets it.
   */
  grant: (topic: string, grant: string | undefined) => void;
  /**
   * Sends on a topic this page listens to — heard by every other page on it, and by this one too with `echo`. `false`
   * when the server refused it or there is no connection.
   */
  publish: (topic: string, type: string, data: unknown, options?: RealtimePublishOptions) => Promise<boolean>;
  onStatus: (listener: StatusListener) => () => void;
  readonly status: RealtimeStatus;
  /** This page's name on its channels — the `from` of what it sends — once connected. */
  readonly me: string | undefined;
  /** How this page is connected right now: a socket, or a stream (also where a socket could not open). */
  readonly transport: RealtimeTransport;
  /** Why the server would not open a topic, when it would not. */
  refusal: (topic: string) => string | undefined;
};

export type RealtimeClientOptions = {
  /** What to connect with. `websocket` falls back to `sse` for good the first time a socket cannot open. */
  transport?: RealtimeTransport;
  fetchImpl?: typeof fetch;
  WebSocketImpl?: typeof WebSocket;
  /**
   * What names the space on the endpoint, for a page that renders it itself with its key on another origin
   * (`withServerCredential`): sent on the stream and every publish. A socket carries no header, so the stream it is.
   */
  credential?: string;
};

/** How long topic changes are gathered before the connection is reopened: a page mounting three channels opens once. */
const GATHER_MS = 30;
const BACKOFF_MS = [500, 1000, 2000, 5000, 10_000];
/** How often an open connection is looked at, for the two below. */
const WATCH_MS = 15_000;
/** A stream says something every 15 s, if only a ping: silent for three of them, its other end is gone and nobody said. */
const SILENT_MS = 45_000;
/** Between two looks this long only a computer that slept: past the minute a hidden tab's timers are held to. */
const ASLEEP_MS = 150_000;
/** How long a publish waits for a connection that is still opening — and, on a socket, for its answer. */
const PUBLISH_WAIT_MS = 5000;
/** How long what both connections of a reopen heard is remembered after the old one goes: a message arrives once. */
const OVERLAP_MS = 2000;

type Ready = { connection: string; token?: string; refused: { topic: string; reason: string }[] };

const isReady = (value: unknown): value is Ready =>
  typeof value === 'object' &&
  value !== null &&
  'connection' in value &&
  typeof value.connection === 'string' &&
  'refused' in value &&
  Array.isArray(value.refused);

const isMessage = (value: unknown): value is RealtimeMessage =>
  typeof value === 'object' &&
  value !== null &&
  'topic' in value &&
  typeof value.topic === 'string' &&
  'type' in value &&
  typeof value.type === 'string';

const isAck = (value: unknown): value is { id: number; ok: boolean } =>
  typeof value === 'object' &&
  value !== null &&
  'id' in value &&
  typeof value.id === 'number' &&
  'ok' in value &&
  typeof value.ok === 'boolean';

/** One `event:`/`data:` block of a Server-Sent Events body. */
const parseEvent = (block: string): { event: string; data: unknown } | undefined => {
  let event = 'message';
  const data: string[] = [];
  for (const line of block.split('\n')) {
    if (line.startsWith('event: ')) {
      event = line.slice(7);
    } else if (line.startsWith('data: ')) {
      data.push(line.slice(6));
    }
  }

  if (!data.length) {
    return undefined;
  }

  try {
    return { event, data: JSON.parse(data.join('\n')) as unknown };
  } catch {
    return undefined;
  }
};

/** One frame of a socket: the same `{ event, data }` the stream sends as an SSE block. */
const parseFrame = (frame: unknown): { event: string; data: unknown } | undefined => {
  try {
    const value: unknown = JSON.parse(String(frame));

    return typeof value === 'object' && value !== null && 'event' in value && typeof value.event === 'string'
      ? { event: value.event, data: 'data' in value ? value.data : undefined }
      : undefined;
  } catch {
    return undefined;
  }
};

/** The socket's address for an endpoint written as a path: the page's own host, `ws:` or `wss:` as the page is. */
const socketUrl = (endpoint: string, query: string): string => {
  const url = new URL(`${endpoint}?${query}`, globalThis.location.href);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';

  return url.href;
};

/** One connection, whichever transport carries it. */
type Connection = {
  topics: string;
  transport: RealtimeTransport;
  me?: string;
  /** When the stream last carried anything, pings included. A socket's pings never reach the page, so it has none. */
  heardAt?: number;
  /** The server let it in (`ready`): until then the connection it replaces is still the one that hears. */
  ready?: true;
  close: () => void;
  publish: (topic: string, type: string, data: unknown, options: RealtimePublishOptions) => Promise<boolean>;
};

/**
 * A page's realtime connection: every topic it listens to over ONE connection — a Server-Sent Events stream it
 * publishes to with requests, or a WebSocket that carries both.
 *
 * The stream is read with `fetch` rather than `EventSource`: an `EventSource` reconnects on its own, with the same
 * topics, to a server that may have just refused them. Reconnecting is this client's decision: after a dropped
 * connection, with a growing wait; never after a refusal — a server that answers 5xx refused nothing: it is on its way
 * back. A connection may also end with nobody saying so (a computer that slept, a network changed): it is found by its
 * silence, and opened again.
 *
 * A socket that closes before it was ever ready is a socket that cannot open here — HTTP/2, a proxy that drops
 * upgrades, or a refusal, which a browser does not let a page read — so the client moves to the stream for good. The
 * stream says which it was.
 */
export const createRealtimeClient = (
  endpoint: string,
  {
    transport: preferred = 'sse',
    fetchImpl = fetch,
    WebSocketImpl = globalThis.WebSocket,
    credential
  }: RealtimeClientOptions = {}
): RealtimeClient => {
  const listeners = new Map<string, Set<MessageListener>>();
  const grants = new Map<string, string>();
  const statusListeners = new Set<StatusListener>();
  let status: RealtimeStatus = 'idle';
  let current: Connection | undefined;
  /**
   * The connection `current` replaces, heard until `current` is ready: a page that listens to one more topic — the next
   * page after a navigation — reopened with every topic, and what was said on the others meanwhile was lost (a run's
   * unread badge missed the event its own thread page caused, every time).
   */
  let previous: Connection | undefined;
  /** What was heard while two connections were open, and a moment after: the copy the other one hears is dropped. */
  const overlapHeard = new Set<string>();
  let overlapUntil = 0;
  let refusals = new Map<string, string>();
  let gather: ReturnType<typeof setTimeout> | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let attempt = 0;
  let watch: ReturnType<typeof setInterval> | undefined;
  let watchedAt = 0;
  let socketsWork = preferred === 'websocket' && typeof WebSocketImpl === 'function' && credential === undefined;

  const topicsKey = (): string => [...listeners.keys()].sort().join(',');

  const setStatus = (next: RealtimeStatus): void => {
    status = next;
    const topics = topicsKey().split(',').filter(Boolean);
    const transport = current?.transport ?? (socketsWork ? 'websocket' : 'sse');
    say(
      next === 'open' ? 'success' : next === 'closed' ? 'warning' : 'info',
      `${next} · ${topics.join(', ') || 'no topics'}`,
      {
        event: 'status',
        status: next,
        topics,
        transport
      }
    );
    statusListeners.forEach(listener => listener(next));
  };

  /** Topics the server will not carry here, and why — kept for `refusal()`, and said. */
  const refuse = (entries: [string, string][]): void => {
    for (const [topic, reason] of entries) {
      refusals.set(topic, reason);
      say('danger', `${topic} refused: ${reason}`, { event: 'refused', topic, reason });
    }
  };

  /** `topics=a,b`, and `&grants=…` for those of them a grant was given for. */
  const queryFor = (topics: string): string => {
    const offered = topics.split(',').flatMap(topic => grants.get(topic) ?? []);

    return `topics=${encodeURIComponent(topics)}${offered.length ? `&grants=${encodeURIComponent(offered.join(','))}` : ''}`;
  };

  /** Lets go of the connection being replaced, keeping what both heard for a moment: its copies may still arrive. */
  const letGoOfPrevious = (): void => {
    if (!previous) {
      return;
    }

    previous.close();
    previous = undefined;
    overlapUntil = Date.now() + OVERLAP_MS;
  };

  /** Heard already on the other connection of a reopen. Only while two are, or were a moment ago: no cost otherwise. */
  const heardTwice = (message: RealtimeMessage): boolean => {
    if (!previous && Date.now() > overlapUntil) {
      overlapHeard.clear();

      return false;
    }

    const key = JSON.stringify([message.topic, message.type, message.at, message.from, message.replayed, message.data]);
    if (overlapHeard.has(key)) {
      return true;
    }

    overlapHeard.add(key);

    return false;
  };

  const deliver = (message: RealtimeMessage): void => {
    if (heardTwice(message)) {
      return;
    }

    // Let go of the topic by the server: refused from now on, so a new grant for it opens it again.
    if (message.type === REVOKED_TYPE && message.from === 'server') {
      refuse([[message.topic, 'revoked']]);
    }

    say('info', `${message.topic} ← ${message.type}`, { event: 'received', message });
    listeners.get(message.topic)?.forEach(listener => listener(message));
  };

  const onReady = (connection: Connection, ready: Ready): void => {
    connection.ready = true;
    letGoOfPrevious();
    connection.me = ready.connection;
    refusals = new Map();
    refuse(ready.refused.map(entry => [entry.topic, entry.reason]));
    attempt = 0;
    setStatus('open');
  };

  /** A connection that ended by itself: dropped, so try again — unless another one replaced it meanwhile. */
  const onDropped = (connection: Connection): void => {
    if (current !== connection) {
      return;
    }

    letGoOfPrevious();
    setStatus('connecting');
    const wait = BACKOFF_MS[Math.min(attempt, BACKOFF_MS.length - 1)];
    attempt += 1;
    retry = setTimeout(open, wait);
  };

  /**
   * Whether a 503 the endpoint answered says its space went under maintenance — told to the page, which loads its
   * maintenance page, rather than tried again as a server that is away.
   */
  const saidUnderMaintenance = async (response: Response): Promise<boolean> => {
    const body: unknown = await response.json().catch(() => undefined);
    if (!maintenanceAnswered(response.status, body)) {
      return false;
    }

    reportSpaceMaintenance({ url: endpoint });

    return true;
  };

  const openStream = (topics: string, query: string): Connection => {
    const controller = new AbortController();
    let token: string | undefined;
    const connection: Connection = {
      topics,
      transport: 'sse',
      heardAt: Date.now(),
      close: () => controller.abort(),
      publish: async (topic, type, data, { echo }) => {
        if (!token) {
          return false;
        }

        const response = await fetchImpl(
          endpoint,
          withServerCredential(credential, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ token, topic, type, data, ...(echo ? { echo } : {}) })
          })
        ).catch(() => undefined);
        if (response?.status === 401 && current === connection) {
          // The server no longer knows this connection — it restarted, or dropped it. A new one gets a new secret.
          open();
        }

        if (response?.status === 503) {
          await saidUnderMaintenance(response);
        }

        return response?.ok ?? false;
      }
    };

    const read = async (response: Response): Promise<void> => {
      const reader = response.body?.getReader();
      if (!reader) {
        return;
      }

      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) {
          return;
        }

        connection.heardAt = Date.now();
        buffer += decoder.decode(value, { stream: true });
        let end = buffer.indexOf('\n\n');
        while (end !== -1) {
          const parsed = parseEvent(buffer.slice(0, end));
          buffer = buffer.slice(end + 2);
          end = buffer.indexOf('\n\n');
          if (parsed?.event === 'ready' && isReady(parsed.data)) {
            token = parsed.data.token;
            onReady(connection, parsed.data);
          } else if (parsed?.event === 'message' && isMessage(parsed.data)) {
            deliver(parsed.data);
          }
        }
      }
    };

    void fetchImpl(
      `${endpoint}?${query}`,
      withServerCredential(credential, {
        headers: { accept: 'text/event-stream' },
        credentials: 'same-origin',
        signal: controller.signal
      })
    )
      .then(async response => {
        if (response.status === 503 && (await saidUnderMaintenance(response))) {
          letGoOfPrevious();
          stopWatching();
          setStatus('closed');

          return;
        }

        if (response.status >= 500 || response.status === 429) {
          throw new Error(`The realtime endpoint answered ${String(response.status)}`);
        }

        if (!response.ok) {
          // Refused — undeclared topics, no access. Asking again with the same topics would be refused again.
          refusals = new Map();
          refuse(topics.split(',').map(topic => [topic, `http_${String(response.status)}`]));
          letGoOfPrevious();
          stopWatching();
          setStatus('closed');

          return;
        }

        await read(response);
        throw new Error('The realtime stream ended');
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          onDropped(connection);
        }
      });

    return connection;
  };

  const openSocket = (topics: string, query: string): Connection => {
    const socket = new WebSocketImpl(socketUrl(endpoint, query));
    const acks = new Map<number, (ok: boolean) => void>();
    let nextId = 0;
    let ready = false;
    let closedByUs = false;
    const settleAll = (): void => {
      acks.forEach(settle => settle(false));
      acks.clear();
    };

    const connection: Connection = {
      topics,
      transport: 'websocket',
      close: () => {
        closedByUs = true;
        settleAll();
        socket.close();
      },
      publish: (topic, type, data, { echo }) =>
        new Promise(resolve => {
          if (socket.readyState !== socket.OPEN) {
            resolve(false);

            return;
          }

          nextId += 1;
          const id = nextId;
          const timer = setTimeout(() => {
            acks.delete(id);
            resolve(false);
          }, PUBLISH_WAIT_MS);
          acks.set(id, ok => {
            clearTimeout(timer);
            resolve(ok);
          });
          socket.send(JSON.stringify({ id, topic, type, data, ...(echo ? { echo } : {}) }));
        })
    };

    socket.onmessage = event => {
      const parsed = parseFrame(event.data);
      if (parsed?.event === 'ready' && isReady(parsed.data)) {
        ready = true;
        onReady(connection, parsed.data);
      } else if (parsed?.event === 'message' && isMessage(parsed.data)) {
        deliver(parsed.data);
      } else if (parsed?.event === 'ack' && isAck(parsed.data)) {
        acks.get(parsed.data.id)?.(parsed.data.ok);
        acks.delete(parsed.data.id);
      }
    };

    socket.onclose = event => {
      settleAll();
      if (closedByUs || current !== connection) {
        return;
      }

      // Its space went under maintenance: the page loads its maintenance page, and nothing is opened again meanwhile.
      if (event.code === MAINTENANCE_CLOSE_CODE) {
        reportSpaceMaintenance({ url: endpoint });
        letGoOfPrevious();
        stopWatching();
        setStatus('closed');

        return;
      }

      if (!ready) {
        // Never opened here: the stream from now on — it works wherever HTTP does, and says why if it was refused.
        socketsWork = false;
        open();

        return;
      }

      onDropped(connection);
    };

    return connection;
  };

  /** What a connection's own events never tell: the computer slept, the network came back, a stream went silent. */
  const lookAgain = (): void => {
    const now = Date.now();
    const slept = now - watchedAt > ASLEEP_MS;
    watchedAt = now;
    if (slept || (current?.heardAt !== undefined && now - current.heardAt > SILENT_MS)) {
      reopenSoon(true);
    }
  };

  const networkBack = (): void => reopenSoon(true);

  const startWatching = (): void => {
    if (watch) {
      return;
    }

    watchedAt = Date.now();
    watch = setInterval(lookAgain, WATCH_MS);
    window.addEventListener('online', networkBack);
  };

  const stopWatching = (): void => {
    clearInterval(watch);
    watch = undefined;
    window.removeEventListener('online', networkBack);
  };

  function open(): void {
    // The one that hears is kept until its replacement is let in; one that never was goes now.
    if (current?.ready) {
      previous?.close();
      previous = current;
    } else {
      current?.close();
    }

    current = undefined;
    const topics = topicsKey();
    if (!topics) {
      letGoOfPrevious();
      stopWatching();
      setStatus('idle');

      return;
    }

    setStatus('connecting');
    startWatching();
    const query = queryFor(topics);
    current = socketsWork ? openSocket(topics, query) : openStream(topics, query);
  }

  /** Reopens, after gathering what else changes, when the topics differ — or, `force`d, whatever they are. */
  const reopenSoon = (force = false): void => {
    clearTimeout(gather);
    clearTimeout(retry);
    gather = setTimeout(() => {
      if (force || current?.topics !== topicsKey()) {
        open();
      }
    }, GATHER_MS);
  };

  /**
   * Open AND listening to `topic`. A connection that is open on the topics of a moment ago — a page that just started
   * listening to one more, the next page after a navigation — would have its publish refused as not subscribed, so
   * a publish waits for the connection that includes it.
   */
  const covers = (topic: string): boolean => status === 'open' && current?.topics.split(',').includes(topic) === true;

  const whenOpen = (topic: string): Promise<boolean> =>
    covers(topic)
      ? Promise.resolve(true)
      : new Promise(resolve => {
          const timer = setTimeout(() => {
            stop();
            resolve(false);
          }, PUBLISH_WAIT_MS);
          const stop = client.onStatus(next => {
            if (next === 'closed' || covers(topic)) {
              clearTimeout(timer);
              stop();
              resolve(next !== 'closed');
            }
          });
        });

  const client: RealtimeClient = {
    subscribe: (topic, listener) => {
      const set = listeners.get(topic) ?? new Set<MessageListener>();
      set.add(listener);
      listeners.set(topic, set);
      reopenSoon();

      return () => {
        set.delete(listener);
        if (!set.size) {
          listeners.delete(topic);
          grants.delete(topic);
          reopenSoon();
        }
      };
    },
    grant: (topic, grant) => {
      if (grants.get(topic) === grant) {
        return;
      }

      // The latest one given: a page that asked its action again holds the grant that is still good.
      if (grant) {
        grants.set(topic, grant);
      } else {
        grants.delete(topic);
      }

      // Reopening a connection that already holds the topic would only drop what is said meanwhile — a member leaving,
      // for one. A grant matters to a topic the server has not let in yet: refused, or being asked for without it.
      const admitted = covers(topic) && !refusals.has(topic);
      if (grant && listeners.has(topic) && !admitted) {
        reopenSoon(true);
      }
    },
    publish: async (topic, type, data, options = {}) => {
      const delivered = (await whenOpen(topic)) && current ? await current.publish(topic, type, data, options) : false;
      say(delivered ? 'info' : 'danger', `${topic} → ${type}${delivered ? '' : ' (not delivered)'}`, {
        event: 'published',
        topic,
        type,
        data,
        delivered
      });

      return delivered;
    },
    onStatus: listener => {
      statusListeners.add(listener);

      return () => statusListeners.delete(listener);
    },
    get status() {
      return status;
    },
    get me() {
      return current?.me;
    },
    get transport() {
      return current?.transport ?? (socketsWork ? 'websocket' : 'sse');
    },
    refusal: topic => refusals.get(topic)
  };

  return client;
};

/** What the connection does, said in the dev tools' Logs the way a request is in a browser's network panel. */
const say = (logType: Exclude<LogType, 'custom'>, message: string, params: LogRealtime['params']): void => {
  if (logType === 'success') {
    pConsole.success('realtime', message, params);
  } else if (logType === 'warning') {
    pConsole.warning('realtime', message, params);
  } else if (logType === 'danger') {
    pConsole.danger('realtime', message, params);
  } else {
    pConsole.info('realtime', message, params);
  }
};

const clients = new Map<string, RealtimeClient>();

/** The page's client for an endpoint: one connection, however many elements and plugins listen. */
export const realtimeClientFor = (
  endpoint: string,
  transport: RealtimeTransport = 'sse',
  credential?: string
): RealtimeClient => {
  // Two spaces drawn from one server on a page: one connection each, every one naming its own.
  const key = `${transport} ${endpoint} ${credential ?? ''}`;
  const existing = clients.get(key);
  if (existing) {
    return existing;
  }

  const client = createRealtimeClient(endpoint, { transport, ...(credential ? { credential } : {}) });
  clients.set(key, client);

  return client;
};
