import { afterEach, describe, expect, it, vi } from 'vitest';

import { createRealtimeClient } from './client';
import { MAINTENANCE_CLOSE_CODE } from './topics';
import { onSpaceMaintenance } from '../maintenance';
import { trackPresence } from './presence';
import { pConsole } from '../devTools/utils/PlitziConsole';

import type { RealtimeMember } from './presence';
import type { LogRealtime } from '../types/DevToolsTypes';
import type { RealtimeMessage } from '../types/RealtimeTypes';

const wait = (ms = 60) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * A server in miniature: each GET is a stream the test writes events into; each POST is recorded.
 */
const fakeServer = (answer: (url: string) => number = () => 200) => {
  const streams: { url: string; push: (event: string, data: unknown) => void; end: () => void }[] = [];
  const posts: Record<string, unknown>[] = [];
  const encoder = new TextEncoder();

  const fetchImpl: typeof fetch = (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (init?.method === 'POST') {
      posts.push(JSON.parse(typeof init.body === 'string' ? init.body : '{}') as Record<string, unknown>);

      return Promise.resolve(new Response(null, { status: 204 }));
    }

    const status = answer(url);
    if (status !== 200) {
      return Promise.resolve(new Response('{}', { status }));
    }

    let controller: ReadableStreamDefaultController<Uint8Array> | undefined;
    const body = new ReadableStream<Uint8Array>({
      start: given => {
        controller = given;
      }
    });
    streams.push({
      url,
      push: (event, data) => controller?.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)),
      end: () => controller?.close()
    });
    init?.signal?.addEventListener('abort', () => {
      try {
        controller?.close();
      } catch {
        // Already closed.
      }
    });

    return Promise.resolve(new Response(body, { status: 200 }));
  };

  return { fetchImpl, streams, posts };
};

const message = (overrides: Partial<RealtimeMessage>): RealtimeMessage => ({
  topic: 'board:1',
  type: 'cursor',
  data: null,
  from: 'other',
  at: Date.now(),
  ...overrides
});

const stops: (() => void)[] = [];
afterEach(() => stops.splice(0).forEach(stop => stop()));

describe('createRealtimeClient', () => {
  it('says what the connection does in the dev tools: its status, each message in and out, every refusal', async () => {
    const said: LogRealtime['params'][] = [];
    const record = (_: unknown, __: unknown, params: unknown) => {
      // Nothing but the client logs while this runs, and it logs only realtime entries.
      said.push(params as LogRealtime['params']);
    };
    const spies = (['info', 'success', 'warning', 'danger'] as const).map(method =>
      vi.spyOn(pConsole, method).mockImplementation(record)
    );
    const server = fakeServer();
    const client = createRealtimeClient('/_realtime', { fetchImpl: server.fetchImpl });
    stops.push(client.subscribe('board:1', () => undefined));
    await wait();
    server.streams[0].push('ready', {
      connection: 'me',
      token: 'secret',
      topics: ['board:1'],
      refused: [{ topic: 'room:alpha', reason: 'ungranted' }]
    });
    server.streams[0].push('message', message({}));
    await wait();
    await client.publish('board:1', 'cursor', { x: 1 });
    spies.forEach(spy => spy.mockRestore());

    expect(said.map(params => params.event)).toEqual(['status', 'refused', 'status', 'received', 'published']);
    expect(said[0]).toEqual({ event: 'status', status: 'connecting', topics: ['board:1'], transport: 'sse' });
    expect(said[1]).toEqual({ event: 'refused', topic: 'room:alpha', reason: 'ungranted' });
    expect(said.at(-1)).toEqual({
      event: 'published',
      topic: 'board:1',
      type: 'cursor',
      data: { x: 1 },
      delivered: true
    });
  });

  it('opens ONE connection for the topics a page listens to, and delivers each message to its topic', async () => {
    const server = fakeServer();
    const client = createRealtimeClient('/_realtime', { fetchImpl: server.fetchImpl });
    const board: RealtimeMessage[] = [];
    const chat: RealtimeMessage[] = [];
    stops.push(client.subscribe('board:1', entry => board.push(entry)));
    stops.push(client.subscribe('chat:1', entry => chat.push(entry)));
    await wait();

    expect(server.streams).toHaveLength(1);
    expect(decodeURIComponent(server.streams[0].url)).toBe('/_realtime?topics=board:1,chat:1');

    server.streams[0].push('ready', { connection: 'me', token: 'secret', topics: ['board:1', 'chat:1'], refused: [] });
    server.streams[0].push('message', message({}));
    await wait(10);

    expect(client.status).toBe('open');
    expect(client.me).toBe('me');
    expect(board).toHaveLength(1);
    expect(chat).toHaveLength(0);
  });

  // encore-10: a thread page opened by client navigation listened to its thread's topic; the reopen dropped the inbox
  // event the opening caused, and the header's unread badge stayed.
  it('hears its topics on the connection it replaces until the new one is let in — each message once', async () => {
    const server = fakeServer();
    const client = createRealtimeClient('/_realtime', { fetchImpl: server.fetchImpl });
    const inbox: RealtimeMessage[] = [];
    stops.push(client.subscribe('inbox:dax', entry => inbox.push(entry)));
    await wait();
    server.streams[0].push('ready', { connection: 'a', token: 'a', topics: ['inbox:dax'], refused: [] });
    await wait(10);

    stops.push(client.subscribe('dm:1', () => undefined));
    await wait();
    expect(server.streams).toHaveLength(2);
    const said = message({ topic: 'inbox:dax', type: 'thread', data: { thread: 1 } });
    server.streams[0].push('message', said);
    await wait(10);
    expect(inbox.map(entry => entry.type)).toEqual(['thread']);

    // The same message on both, as the server sends it to each connection on the topic: heard once.
    server.streams[1].push('ready', { connection: 'b', token: 'b', topics: ['inbox:dax', 'dm:1'], refused: [] });
    server.streams[1].push('message', said);
    server.streams[1].push('message', { ...said, at: said.at + 1 });
    await wait(10);
    expect(inbox).toHaveLength(2);
    expect(client.me).toBe('b');
  });

  it('sends the grant a private topic was given, and reopens for a new one only where it was not let in', async () => {
    const server = fakeServer();
    const client = createRealtimeClient('/_realtime', { fetchImpl: server.fetchImpl });
    const listen = () => undefined;
    client.grant('room:alpha', 'g1');
    stops.push(client.subscribe('room:alpha', listen));
    stops.push(client.subscribe('board:1', listen));
    await wait();

    expect(decodeURIComponent(server.streams[0].url)).toBe('/_realtime?topics=board:1,room:alpha&grants=g1');

    // Let in: a page that read its board again holds a new grant, and nothing is reopened — a reconnect would drop
    // whatever is said meanwhile.
    server.streams[0].push('ready', { connection: 'me', topics: ['board:1', 'room:alpha'], refused: [] });
    await wait(10);
    client.grant('room:alpha', 'g2');
    await wait();

    expect(server.streams).toHaveLength(1);
  });

  it('reopens with a grant for a topic the server refused without one', async () => {
    const server = fakeServer();
    const client = createRealtimeClient('/_realtime', { fetchImpl: server.fetchImpl });
    stops.push(client.subscribe('room:alpha', () => undefined));
    stops.push(client.subscribe('board:1', () => undefined));
    await wait();
    server.streams[0].push('ready', {
      connection: 'me',
      topics: ['board:1'],
      refused: [{ topic: 'room:alpha', reason: 'ungranted' }]
    });
    await wait(10);
    client.grant('room:alpha', 'g1');
    await wait();

    expect(server.streams).toHaveLength(2);
    expect(decodeURIComponent(server.streams[1].url)).toBe('/_realtime?topics=board:1,room:alpha&grants=g1');
  });

  it('takes a topic the server let go of as refused, and opens it again with a new grant', async () => {
    const server = fakeServer();
    const client = createRealtimeClient('/_realtime', { fetchImpl: server.fetchImpl });
    const heard: string[] = [];
    client.grant('room:alpha', 'g1');
    stops.push(client.subscribe('room:alpha', entry => heard.push(entry.type)));
    await wait();
    server.streams[0].push('ready', { connection: 'me', topics: ['room:alpha'], refused: [] });
    server.streams[0].push('message', message({ topic: 'room:alpha', type: '$revoked', from: 'server' }));
    await wait(10);

    expect(heard).toEqual(['$revoked']);
    expect(client.refusal('room:alpha')).toBe('revoked');

    client.grant('room:alpha', 'g2');
    await wait();

    expect(decodeURIComponent(server.streams.at(-1)?.url ?? '')).toBe('/_realtime?topics=room:alpha&grants=g2');
  });

  it('keeps a topic’s grant while any listener remains — a canvas and an element share one', async () => {
    const server = fakeServer();
    const client = createRealtimeClient('/_realtime', { fetchImpl: server.fetchImpl });
    client.grant('room:alpha', 'g1');
    const stopCanvas = client.subscribe('room:alpha', () => undefined);
    stops.push(client.subscribe('room:alpha', () => undefined));
    stops.push(client.subscribe('board:1', () => undefined));
    await wait();
    stopCanvas();
    await wait();

    expect(decodeURIComponent(server.streams.at(-1)?.url ?? '')).toBe('/_realtime?topics=board:1,room:alpha&grants=g1');
  });

  it('forgets a topic’s grant with the last listener, so it is not sent for a topic no longer open', async () => {
    const server = fakeServer();
    const client = createRealtimeClient('/_realtime', { fetchImpl: server.fetchImpl });
    client.grant('room:alpha', 'g1');
    const stopRoom = client.subscribe('room:alpha', () => undefined);
    stops.push(client.subscribe('board:1', () => undefined));
    await wait();
    stopRoom();
    await wait();

    expect(decodeURIComponent(server.streams.at(-1)?.url ?? '')).toBe('/_realtime?topics=board:1');
  });

  it('publishes with the connection’s secret once it is open', async () => {
    const server = fakeServer();
    const client = createRealtimeClient('/_realtime', { fetchImpl: server.fetchImpl });
    stops.push(client.subscribe('board:1', () => undefined));
    const sent = client.publish('board:1', 'cursor', { x: 1 });
    await wait();
    server.streams[0].push('ready', { connection: 'me', token: 'secret', topics: ['board:1'], refused: [] });

    expect(await sent).toBe(true);
    expect(server.posts).toEqual([{ token: 'secret', topic: 'board:1', type: 'cursor', data: { x: 1 } }]);
  });

  it('holds a publish on a topic just listened to until the connection that includes it is open', async () => {
    const server = fakeServer();
    const client = createRealtimeClient('/_realtime', { fetchImpl: server.fetchImpl });
    stops.push(client.subscribe('boards', () => undefined));
    await wait();
    server.streams[0].push('ready', { connection: 'first', token: 'old', topics: ['boards'], refused: [] });
    await wait(10);

    stops.push(client.subscribe('room:1', () => undefined));
    const sent = client.publish('room:1', 'pointer', { x: 1 });
    await wait();
    server.streams[1].push('ready', { connection: 'second', token: 'new', topics: ['boards', 'room:1'], refused: [] });

    expect(await sent).toBe(true);
    expect(server.posts).toEqual([{ token: 'new', topic: 'room:1', type: 'pointer', data: { x: 1 } }]);
  });

  it('reconnects after the stream drops, and not after a refusal', async () => {
    const dropped = fakeServer();
    const client = createRealtimeClient('/_realtime', { fetchImpl: dropped.fetchImpl });
    stops.push(client.subscribe('board:1', () => undefined));
    await wait();
    dropped.streams[0].end();

    // Its first try is half a second later: waited for, not slept past, since a busy runner's timers run late.
    await vi.waitFor(() => expect(dropped.streams.length).toBe(2), { timeout: 3_000 });

    const refused = fakeServer(() => 403);
    const other = createRealtimeClient('/_realtime', { fetchImpl: refused.fetchImpl });
    stops.push(other.subscribe('chat:1', () => undefined));
    await wait(700);

    expect(other.status).toBe('closed');
    expect(other.refusal('chat:1')).toBe('http_403');
  });
});

/** A socket the test drives: what the page sent, and the frames the server answers with. */
const fakeSockets = () => {
  const opened: FakeSocket[] = [];

  class FakeSocket {
    static readonly OPEN = 1;
    readonly OPEN = 1;
    readyState = 0;
    sent: Record<string, unknown>[] = [];
    onmessage: ((event: { data: string }) => void) | null = null;
    onclose: ((event: { code: number }) => void) | null = null;

    readonly url: string;

    constructor(url: string) {
      this.url = url;
      opened.push(this);
    }

    send(frame: string) {
      this.sent.push(JSON.parse(frame) as Record<string, unknown>);
    }

    close() {
      this.readyState = 3;
    }

    /** The server's side: accept, send, drop. */
    open() {
      this.readyState = 1;
    }

    push(event: string, data: unknown) {
      this.onmessage?.({ data: JSON.stringify({ event, data }) });
    }

    /** 1006 — gone with no word — unless the server closed it in a code of its own. */
    drop(code = 1006) {
      this.readyState = 3;
      this.onclose?.({ code });
    }
  }

  // The client reads the page's address to build the socket's.
  globalThis.location = { href: 'https://board.example/b/1' } as Location;

  return { opened, WebSocketImpl: FakeSocket as unknown as typeof WebSocket };
};

describe('createRealtimeClient, on a page left open for days', () => {
  afterEach(() => vi.useRealTimers());

  it('goes on asking a server that answers 5xx: a release, never a refusal', async () => {
    let status = 502;
    const server = fakeServer(() => status);
    const client = createRealtimeClient('/_realtime', { fetchImpl: server.fetchImpl });
    stops.push(client.subscribe('board:1', () => undefined));
    await wait();

    expect(client.status).toBe('connecting');
    expect(client.refusal('board:1')).toBeUndefined();

    status = 200;
    await wait(700);
    server.streams[0].push('ready', { connection: 'me', token: 's', refused: [] });
    await wait(10);

    expect(client.status).toBe('open');
  });

  it('opens again a stream gone silent, and leaves alone one that still pings', async () => {
    vi.useFakeTimers();
    const server = fakeServer();
    const client = createRealtimeClient('/_realtime', { fetchImpl: server.fetchImpl });
    stops.push(client.subscribe('board:1', () => undefined));
    await vi.advanceTimersByTimeAsync(60);
    server.streams[0].push('ready', { connection: 'me', token: 's', refused: [] });
    for (let ping = 0; ping < 6; ping += 1) {
      await vi.advanceTimersByTimeAsync(15_000);
      server.streams[0].push('ping', null);
    }

    await vi.advanceTimersByTimeAsync(0);
    expect(server.streams).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(61_000);
    expect(server.streams).toHaveLength(2);
  });

  it('opens again as the network comes back and after the computer slept, and stops looking once nobody listens', async () => {
    vi.useFakeTimers();
    const server = fakeServer();
    const client = createRealtimeClient('/_realtime', { fetchImpl: server.fetchImpl });
    const stop = client.subscribe('board:1', () => undefined);
    await vi.advanceTimersByTimeAsync(60);
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(60);

    expect(server.streams).toHaveLength(2);

    vi.setSystemTime(Date.now() + 3_600_000);
    await vi.advanceTimersByTimeAsync(15_100);

    expect(server.streams).toHaveLength(3);

    stop();
    await vi.advanceTimersByTimeAsync(60);
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(200_000);

    expect(client.status).toBe('idle');
    expect(server.streams).toHaveLength(3);
  });
});

describe('createRealtimeClient over a WebSocket', () => {
  it('opens one socket on the page’s host, publishes as frames and settles each on its ack', async () => {
    const sockets = fakeSockets();
    const client = createRealtimeClient('/_realtime', { transport: 'websocket', WebSocketImpl: sockets.WebSocketImpl });
    const heard: RealtimeMessage[] = [];
    stops.push(client.subscribe('room:1', entry => heard.push(entry)));
    await wait();

    const [socket] = sockets.opened;
    expect(decodeURIComponent(socket.url)).toBe('wss://board.example/_realtime?topics=room:1');

    socket.open();
    socket.push('ready', { connection: 'me', topics: ['room:1'], refused: [] });
    socket.push('message', message({ topic: 'room:1' }));
    expect(client.transport).toBe('websocket');
    expect(heard).toHaveLength(1);

    const sent = client.publish('room:1', 'pointer', { x: 1 });
    await wait(10);
    expect(socket.sent).toEqual([{ id: 1, topic: 'room:1', type: 'pointer', data: { x: 1 } }]);
    socket.push('ack', { id: 1, ok: true, status: 204 });
    expect(await sent).toBe(true);
  });

  it('moves to the stream for good when a socket closes before it was ever ready', async () => {
    const sockets = fakeSockets();
    const server = fakeServer();
    const client = createRealtimeClient('/_realtime', {
      transport: 'websocket',
      WebSocketImpl: sockets.WebSocketImpl,
      fetchImpl: server.fetchImpl
    });
    stops.push(client.subscribe('room:1', () => undefined));
    await wait();
    sockets.opened[0].drop();
    await wait(10);

    expect(server.streams).toHaveLength(1);
    expect(client.transport).toBe('sse');
  });

  // The space went under maintenance while the page was open: told, so it loads its maintenance page, never reopened.
  it('tells the page of a maintenance its socket was closed for, and opens nothing again', async () => {
    const heard = vi.fn();
    stops.push(onSpaceMaintenance(heard));
    const sockets = fakeSockets();
    const client = createRealtimeClient('/_realtime', { transport: 'websocket', WebSocketImpl: sockets.WebSocketImpl });
    stops.push(client.subscribe('room:1', () => undefined));
    await wait();
    const [socket] = sockets.opened;
    socket.open();
    socket.push('ready', { connection: 'me', topics: ['room:1'], refused: [] });

    socket.drop(MAINTENANCE_CLOSE_CODE);
    await wait(700);

    expect(heard).toHaveBeenCalledWith({ url: '/_realtime' });
    expect(client.status).toBe('closed');
    expect(sockets.opened).toHaveLength(1);
  });
});

describe('createRealtimeClient over the stream, under maintenance', () => {
  const underMaintenance = () =>
    new Response(JSON.stringify({ error: 'Back soon', reason: 'maintenance' }), { status: 503 });

  it('tells the page when it is refused for a maintenance, and asks nothing again', async () => {
    const heard = vi.fn();
    stops.push(onSpaceMaintenance(heard));
    const fetchImpl = vi.fn<typeof fetch>(() => Promise.resolve(underMaintenance()));
    const client = createRealtimeClient('/_realtime', { fetchImpl });
    stops.push(client.subscribe('board:1', () => undefined));
    await wait(700);

    expect(heard).toHaveBeenCalledWith({ url: '/_realtime' });
    expect(client.status).toBe('closed');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('tells it too of a publish refused for one, on a stream opened before it began', async () => {
    const heard = vi.fn();
    stops.push(onSpaceMaintenance(heard));
    const server = fakeServer();
    const fetchImpl: typeof fetch = (input, init) =>
      init?.method === 'POST' ? Promise.resolve(underMaintenance()) : server.fetchImpl(input, init);
    const client = createRealtimeClient('/_realtime', { fetchImpl });
    stops.push(client.subscribe('board:1', () => undefined));
    await wait();
    server.streams[0].push('ready', { connection: 'me', token: 't', topics: ['board:1'], refused: [] });
    await wait(10);

    expect(await client.publish('board:1', 'cursor', { x: 1 })).toBe(false);
    expect(heard).toHaveBeenCalledWith({ url: '/_realtime' });
  });
});

describe('trackPresence', () => {
  // A room's player, mounted after an in-site navigation beside the room's channel element, never heard what was playing:
  // the server replays what it keeps once per connection, to the listeners it had then.
  it('hands what the server kept to a listener that came after it was replayed — the newest of each type, said again', async () => {
    const server = fakeServer();
    const client = createRealtimeClient('/_realtime', { fetchImpl: server.fetchImpl });
    const first = trackPresence(client, 'room:1', { onChange: () => undefined });
    stops.push(first.stop);
    await wait();
    server.streams[0].push('ready', { connection: 'me', token: 'secret', topics: ['room:1'], refused: [] });
    const kept = (type: string, data: unknown, at: number) =>
      message({ topic: 'room:1', type, data, from: 'server', at, retained: true, replayed: true });
    server.streams[0].push('message', kept('now', { trackId: 'old' }, 1));
    server.streams[0].push('message', kept('now', { trackId: 'phoenix' }, 2));
    server.streams[0].push('message', kept('rules', { locked: true }, 3));
    server.streams[0].push('message', kept('rules', null, 4));
    server.streams[0].push('message', message({ topic: 'room:1', type: 'clap', data: 1, from: 'bob' }));
    await wait(10);

    const heard: RealtimeMessage[] = [];
    const late = trackPresence(client, 'room:1', { onChange: () => undefined, onMessage: each => heard.push(each) });
    stops.push(late.stop);

    expect(heard.map(({ type, data, replayed }) => [type, data, replayed])).toEqual([
      ['now', { trackId: 'phoenix' }, true]
    ]);
  });

  it('forgets who is there once let go of the topic — without telling anyone left', async () => {
    const server = fakeServer();
    const client = createRealtimeClient('/_realtime', { fetchImpl: server.fetchImpl });
    let members: RealtimeMember[] = [];
    const departed: string[] = [];
    const tracker = trackPresence(client, 'board:1', {
      onChange: next => {
        members = next;
      },
      onDepart: member => departed.push(member.from)
    });
    stops.push(tracker.stop);
    await wait();
    server.streams[0].push('ready', { connection: 'me', token: 'secret', topics: ['board:1'], refused: [] });
    server.streams[0].push('message', message({ type: '$presence', from: 'bob', data: { name: 'Bob' } }));
    await wait(10);
    server.streams[0].push('message', message({ type: '$revoked', from: 'server' }));
    await wait(10);

    expect(members.filter(member => !member.me)).toEqual([]);
    expect(departed).toEqual([]);
  });

  /** A reaction is shown by the page that sent it too, when it asks: once the server took it, stamped as everyone's. */
  it('hands a page back what it sent only when it asked to hear it', async () => {
    const server = fakeServer();
    const client = createRealtimeClient('/_realtime', { fetchImpl: server.fetchImpl });
    const heard: RealtimeMessage[] = [];
    const tracker = trackPresence(client, 'board:1', {
      onChange: () => undefined,
      onMessage: entry => heard.push(entry)
    });
    stops.push(tracker.stop);
    await wait();
    server.streams[0].push('ready', { connection: 'me', token: 'secret', topics: ['board:1'], refused: [] });
    await wait(10);

    await client.publish('board:1', 'react', { emoji: '✨' }, { echo: true });
    await client.publish('board:1', 'cursor', { x: 1 });
    expect(server.posts.map(post => post.echo)).toEqual([true, undefined]);

    server.streams[0].push('message', message({ type: 'react', from: 'me', echo: true }));
    server.streams[0].push('message', message({ type: 'cursor', from: 'me' }));
    await wait(10);
    expect(heard.map(entry => entry.type)).toEqual(['react']);
  });

  it('keeps who announced themselves, drops who left, and answers a newcomer with its own state', async () => {
    const server = fakeServer();
    const client = createRealtimeClient('/_realtime', { fetchImpl: server.fetchImpl });
    let members: RealtimeMember[] = [];
    const tracker = trackPresence(client, 'board:1', {
      onChange: next => {
        members = next;
      }
    });
    stops.push(tracker.stop);
    await wait();
    server.streams[0].push('ready', { connection: 'me', token: 'secret', topics: ['board:1'], refused: [] });
    tracker.set({ name: 'Ana' });
    await wait(10);

    server.streams[0].push('message', message({ type: '$presence', from: 'bob', data: { name: 'Bob' } }));
    await wait(10);
    expect(members.map(member => [member.from, member.me])).toEqual([
      ['me', true],
      ['bob', false]
    ]);

    const before = server.posts.length;
    server.streams[0].push('message', message({ type: '$join', from: 'carla' }));
    await wait(10);
    expect(server.posts.slice(before)).toEqual([
      { token: 'secret', topic: 'board:1', type: '$presence', data: { name: 'Ana' } }
    ]);

    server.streams[0].push('message', message({ type: '$leave', from: 'bob' }));
    await wait(10);
    expect(members.map(member => member.from)).toEqual(['me']);
  });

  it('tells who arrived after this page, once they said who they are, and who left, as they were', async () => {
    const server = fakeServer();
    const client = createRealtimeClient('/_realtime', { fetchImpl: server.fetchImpl });
    const arrived: unknown[] = [];
    const departed: unknown[] = [];
    const tracker = trackPresence(client, 'board:1', {
      onChange: () => undefined,
      onArrive: member => arrived.push(member.state),
      onDepart: member => departed.push(member.state)
    });
    stops.push(tracker.stop);
    await wait();
    server.streams[0].push('ready', { connection: 'me', token: 'secret', topics: ['board:1'], refused: [] });
    tracker.set({ name: 'Ana' });
    // Already here: Bob answers this page's arrival with who he is. That is not Bob arriving.
    server.streams[0].push('message', message({ type: '$presence', from: 'bob', data: { name: 'Bob' } }));
    // Carla comes after: her `$join`, then who she is — she arrives then, and only once however often she says it.
    server.streams[0].push('message', message({ type: '$join', from: 'carla' }));
    await wait(10);
    expect(arrived).toEqual([]);
    server.streams[0].push('message', message({ type: '$presence', from: 'carla', data: { name: 'Carla' } }));
    server.streams[0].push('message', message({ type: '$presence', from: 'carla', data: { name: 'Carla' } }));
    await wait(10);
    expect(arrived).toEqual([{ name: 'Carla' }]);

    server.streams[0].push('message', message({ type: '$leave', from: 'bob' }));
    server.streams[0].push('message', message({ type: '$leave', from: 'nobody' }));
    await wait(10);
    expect(departed).toEqual([{ name: 'Bob' }]);
  });

  it('is one member per page: a tracker started late knows everyone, and the last one to stop leaves', async () => {
    const server = fakeServer();
    const client = createRealtimeClient('/_realtime', { fetchImpl: server.fetchImpl });
    const first = trackPresence(client, 'board:1', { onChange: () => undefined });
    await wait();
    server.streams[0].push('ready', { connection: 'me', token: 'secret', topics: ['board:1'], refused: [] });
    server.streams[0].push('message', message({ type: '$presence', from: 'bob', data: { name: 'Bob' } }));
    await wait(10);

    let late: RealtimeMember[] = [];
    const second = trackPresence(client, 'board:1', {
      onChange: next => {
        late = next;
      }
    });
    expect(late.map(member => member.from)).toEqual(['bob']);

    first.set({ name: 'Ana' });
    expect(second.members().map(member => [member.from, member.me])).toEqual([
      ['me', true],
      ['bob', false]
    ]);

    first.stop();
    server.streams[0].push('message', message({ type: '$leave', from: 'bob' }));
    await wait(10);
    expect(late.map(member => member.from)).toEqual(['me']);
    second.stop();
  });
});

describe('createRealtimeClient, for a page naming its space with its key', () => {
  // A page that renders the space itself with its key, its channels on a server of another origin: the key names the
  // space there, and a socket carries no header — it listens on the stream, and says each publish with the key too.
  it('names the space with the page’s key on the stream and every publish, never over a socket', async () => {
    const asked: (string | null)[] = [];
    const server = fakeServer();
    const fetchImpl: typeof fetch = (input, init) => {
      asked.push(new Headers(init?.headers).get('authorization'));

      return server.fetchImpl(input, init);
    };
    const WebSocketImpl = vi.fn();
    const client = createRealtimeClient('https://ssr.example.com/_realtime', {
      transport: 'websocket',
      fetchImpl,
      WebSocketImpl: WebSocketImpl as unknown as typeof WebSocket, // Never constructed: a socket carries no header.
      credential: 'render-key'
    });
    stops.push(client.subscribe('board:1', () => undefined));
    await wait();
    server.streams[0].push('ready', { connection: 'me', token: 'secret', topics: ['board:1'], refused: [] });
    await wait();
    await client.publish('board:1', 'cursor', { x: 1 });

    expect(WebSocketImpl).not.toHaveBeenCalled();
    expect(asked).toEqual(['Bearer render-key', 'Bearer render-key']);
  });
});
