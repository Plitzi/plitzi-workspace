import { readRawBody, verifySignature } from '@plitzi/sdk-kernel/http';
import { isRecord } from '@plitzi/sdk-shared/helpers';

import type { CacheEventsConfig, CacheFilter, CacheManager } from '../../../types';
import type { BaseContext, SignatureVerification, Stage } from '@plitzi/sdk-kernel/http';

/**
 * What the deployment's backend tells this server of its data as it changes (`cache.events`): the pages and answers
 * kept of what changed are dropped, on every replica, and drawn again for the next visitor — rather than when their
 * TTL runs out. A salon's menu edited in its backend's own tools is on its pages at once. Each event is signed by the
 * backend with a secret both hold; one not signed so is refused before anything is read of it.
 */

export const CACHE_EVENTS_PATH = '/_plitzi/cache/events';

export const CACHE_EVENT_TYPES = ['pages.changed'] as const;

/** What changed — every field narrows it, none is everything this server keeps. */
export type CacheEvent = { type: (typeof CACHE_EVENT_TYPES)[number] } & CacheFilter;

const FILTER_FIELDS = ['spaceId', 'environment', 'hostname', 'tenant'] as const;

const SIGNATURE: SignatureVerification = { header: 'x-plitzi-signature', algorithm: 'sha256' };

type EventResult = CacheEvent & { dropped: number; message: string };

const isEventType = (value: unknown): value is CacheEvent['type'] => CACHE_EVENT_TYPES.some(type => type === value);

/** One event as the backend sent it, or what is wrong with it. */
const eventOf = (entry: unknown, at: string): CacheEvent | string => {
  if (!isRecord(entry) || !isEventType(entry.type)) {
    return `${at} is none of ${CACHE_EVENT_TYPES.join(', ')}: { type, ${FILTER_FIELDS.join('?, ')}? }`;
  }

  const unknown = Object.keys(entry).filter(key => key !== 'type' && !FILTER_FIELDS.some(field => field === key));
  if (unknown.length > 0) {
    return `${at} says ${unknown.join(', ')}, which narrow nothing: it takes ${FILTER_FIELDS.join(', ')}`;
  }

  const { spaceId, environment, hostname, tenant } = entry;
  if (spaceId !== undefined && (typeof spaceId !== 'number' || !Number.isInteger(spaceId))) {
    return `${at}'s spaceId is the space's id, a number`;
  }

  for (const [name, value] of [
    ['environment', environment],
    ['hostname', hostname],
    ['tenant', tenant]
  ] as const) {
    if (value !== undefined && (typeof value !== 'string' || value === '')) {
      return `${at}'s ${name} is a name, as text`;
    }
  }

  return {
    type: entry.type,
    ...(typeof spaceId === 'number' ? { spaceId } : {}),
    ...(typeof environment === 'string' ? { environment } : {}),
    ...(typeof hostname === 'string' ? { hostname } : {}),
    ...(typeof tenant === 'string' ? { tenant } : {})
  };
};

/** The events a body says, or what is wrong with it — every one checked before any is applied. */
const eventsOf = (value: unknown): { ok: true; events: CacheEvent[] } | { ok: false; problem: string } => {
  const entries = Array.isArray(value) ? value : [value];
  const events: CacheEvent[] = [];
  for (const [index, entry] of entries.entries()) {
    const event = eventOf(entry, entries.length > 1 ? `event ${String(index + 1)}` : 'the event');
    if (typeof event === 'string') {
      return { ok: false, problem: event };
    }

    events.push(event);
  }

  return events.length > 0 ? { ok: true, events } : { ok: false, problem: 'no event was sent' };
};

/** What an event narrowed to, in words: "of tenant lola on salons.example". */
const scopeOf = ({ spaceId, environment, hostname, tenant }: CacheFilter): string =>
  [
    tenant === undefined ? '' : `of tenant ${tenant}`,
    spaceId === undefined ? '' : `of space ${String(spaceId)}`,
    environment === undefined ? '' : `in ${environment}`,
    hostname === undefined ? '' : `on ${hostname}`
  ]
    .filter(Boolean)
    .join(' ') || 'of every space this server serves';

const filterOf = ({ type: _type, ...filter }: CacheEvent): CacheFilter => filter;

const answer = (ctx: BaseContext, status: number, body: unknown): true => {
  ctx.res.setStatus(status);
  ctx.res.setHeader('Content-Type', 'application/json');
  ctx.res.send(JSON.stringify(body));

  return true;
};

/**
 * The route that hears them, given the cache every replica is told through (`server.cache`) — read when an event
 * arrives, since the fleet's is known only once the server is.
 */
export const createCacheEventsStage = (
  config: CacheEventsConfig,
  cacheOf: () => CacheManager | null
): Stage<BaseContext> => {
  if (config.secret.length < 32) {
    throw new Error(
      `\`cache.events.secret\` is ${String(config.secret.length)} characters; the backend signs its events with it, so ` +
        'it takes at least 32 — `openssl rand -base64 48` makes one, given to both'
    );
  }

  const verification: SignatureVerification = { ...SIGNATURE, ...config.signature };

  const apply = (event: CacheEvent): EventResult => {
    const cache = cacheOf();
    if (!cache) {
      return {
        ...event,
        dropped: 0,
        message: 'This server keeps no pages (cache.ttlMs and rsc.cacheTtlMs are 0): every page is drawn as asked'
      };
    }

    // Counted in the process that heard it: every other process and replica drops its own as it is told, uncounted.
    const dropped = cache.invalidate(filterOf(event));
    const kept = dropped === 1 ? '1 kept page or answer' : `${String(dropped)} kept pages and answers`;

    return {
      ...event,
      dropped,
      message: `${kept} ${scopeOf(event)} dropped here — every other process and replica serving it drops its own`
    };
  };

  return async ctx => {
    const { raw, req, res } = ctx;
    if (req.path !== CACHE_EVENTS_PATH) {
      return false;
    }

    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');

      return answer(ctx, 405, { error: 'The backend posts its events: POST, signed' });
    }

    const text = await readRawBody(raw);
    const signed = verifySignature(verification, config.secret, req.headers, text);
    if (!signed.ok) {
      return answer(ctx, 401, {
        error: `The event is not signed with the secret this server shares with the backend: ${signed.reason}`
      });
    }

    let body: unknown;
    try {
      body = text ? JSON.parse(text) : undefined;
    } catch {
      return answer(ctx, 400, { error: 'The event is not JSON' });
    }

    const read = eventsOf(config.read ? config.read(body) : body);
    if (!read.ok) {
      return answer(ctx, 400, { error: `The event does not read: ${read.problem}` });
    }

    return answer(ctx, 200, { results: read.events.map(apply) });
  };
};
