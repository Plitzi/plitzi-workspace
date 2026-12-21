import { createMemoryKv } from '../../engine/runtime/memoryKv';
import { createChannelResolver } from '../declarations';
import { createRealtimeGrants } from '../grants';
import { handleRealtimePublish, handleRealtimeSubscribe } from '../handlers';

import type { RealtimeGrants } from '../grants';
import type { RealtimeHub } from '../hub';
import type { SSRRequest, SSRResponseHelpers } from '@plitzi/sdk-kernel/types';
import type { ChannelDeclarations, OfflineDataRaw, RealtimeMessage, SSRUser } from '@plitzi/sdk-shared';

/** What the realtime tests share: the channels a space declares, a page connected to them, a publish. */

export const CHANNELS: ChannelDeclarations = {
  'board:{id}': { access: { mode: 'public' }, presence: true, maxMessageBytes: 64, messagesPerSecond: 2 },
  'members:{id}': { access: { mode: 'session' } },
  'scores:{id}': { access: { mode: 'public' }, publish: 'server' },
  'room:{id}': { access: { mode: 'public' }, grant: true, presence: true },
  'desk:{id}': { access: { mode: 'public' }, publish: 'server', retain: true }
};

/** A space that declares `CHANNELS`, as the server's adapters answer it. */
export const DECLARING = {
  document: () =>
    Promise.resolve({ schema: { settings: { channels: CHANNELS } }, style: {} } as unknown as OfflineDataRaw)
};

/** The grants every page of these tests is checked against, as a server keeps them. */
export const GRANTS = createRealtimeGrants(createMemoryKv());

export const SPACE = { spaceId: 1, environment: 'main' };

/** The documents a space with these channels answers — only the part the resolver reads is real. */
export const resolverFor = (channels: ChannelDeclarations) =>
  createChannelResolver(() =>
    Promise.resolve({ schema: { settings: { channels } }, style: {} } as unknown as OfflineDataRaw)
  );

/** A raw response a stream writes into: the events a page would have received, parsed. */
export const buildRaw = () => {
  const written: string[] = [];
  const raw = {
    headersSent: false,
    statusCode: 200,
    setHeader: () => undefined,
    removeHeader: () => undefined,
    getHeaders: () => ({}),
    writeHead() {
      this.headersSent = true;

      return undefined;
    },
    write: (chunk: string) => {
      written.push(chunk);

      return undefined;
    },
    end: () => undefined
  };
  const events = (): { event: string; data: unknown }[] =>
    written
      .filter(chunk => chunk.startsWith('event: '))
      .map(chunk => {
        const [eventLine, dataLine] = chunk.split('\n');

        return { event: eventLine.slice(7), data: JSON.parse(dataLine.slice(6)) as unknown };
      });

  return { raw, events };
};

export const buildRes = () => {
  const sent = { status: 200, body: '' };
  const res: SSRResponseHelpers = {
    status: 200,
    headers: {},
    setHeader: () => undefined,
    removeHeader: () => undefined,
    setStatus: code => {
      sent.status = code;
    },
    send: body => {
      sent.body = typeof body === 'string' ? body : body.toString('utf-8');
    },
    write: () => undefined,
    end: () => undefined
  };

  return { res, sent };
};

export const request = (
  query: Record<string, string>,
  user?: Partial<SSRUser>,
  body?: unknown,
  headers: Record<string, string> = {}
): SSRRequest =>
  ({
    method: 'GET',
    path: '/_realtime',
    query,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    ctx: { spaceDeployment: { spaceId: 1, environment: 'main', revision: 0 }, ...(user ? { user } : {}) }
  }) as unknown as SSRRequest;

/** A page connected to `topics`: its `ready` event, what it hears, and how to close it. */
export const connect = async (
  hub: RealtimeHub,
  topics: string,
  user?: Partial<SSRUser>,
  grants?: string,
  store: RealtimeGrants = GRANTS,
  headers?: Record<string, string>
) => {
  const { raw, events } = buildRaw();
  const { res, sent } = buildRes();
  const controller = new AbortController();
  const done = handleRealtimeSubscribe({
    req: request({ topics, ...(grants === undefined ? {} : { grants }) }, user, undefined, headers),
    res,
    raw,
    signal: controller.signal,
    hub,
    resolveChannels: resolverFor(CHANNELS),
    grants: store
  });
  await new Promise(resolve => setTimeout(resolve, 0));
  const ready = events().find(entry => entry.event === 'ready')?.data as
    { connection: string; token: string; topics: string[]; refused: { topic: string; reason: string }[] } | undefined;
  const heard = (): RealtimeMessage[] =>
    events()
      .filter(entry => entry.event === 'message')
      .map(entry => entry.data as RealtimeMessage);

  return { ready, heard, sent, done, close: async () => (controller.abort(), done) };
};

export const publish = async (hub: RealtimeHub, body: Record<string, unknown>) => {
  const { res, sent } = buildRes();
  await handleRealtimePublish({ req: request({}, undefined, body), res, hub });

  return sent.status;
};
