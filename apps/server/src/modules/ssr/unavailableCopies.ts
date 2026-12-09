import { serverLog } from '@plitzi/sdk-kernel/log';
import { redisClientOf, redisPrefixOf } from '@plitzi/sdk-kernel/redis';
import { UNAVAILABLE_RESPONSE_HEADER } from '@plitzi/sdk-shared/navigation';

import { sendScriptPolicy } from './scriptPolicy';
import { UNAVAILABLE_RETRY_AFTER_S } from './unavailable';

import type { SSRPageSecurityConfig } from '../../types';
import type { RedisConnection } from '@plitzi/sdk-kernel/redis';
import type { SSRRequest, SSRResponseHelpers } from '@plitzi/sdk-kernel/types';

/** How long a copy of a host's unavailable page is kept where the deployment shares it, in seconds: an outage, and more. */
export const UNAVAILABLE_COPY_TTL_S = 30 * 24 * 3600;

/** How often this process draws a host's copy again by itself, in ms: each draw is one render. */
export const UNAVAILABLE_COPY_EVERY_MS = 60 * 60 * 1000;

/**
 * The copy of each host's unavailable page this server keeps (`UNAVAILABLE_COPY_PATH`), for when it cannot serve the
 * space — its stores gone (`platformDown`): kept in this process, and in the deployment's Redis for every replica — one
 * started during an outage too. By host: a space that cannot be read is known by nothing else. A copy is kept only of a
 * page that is drawn for `platformDown`, so having one is the space saying it wants it shown.
 */
/** A copy as drawn: the page, and the nonce its scripts were drawn with — what its script policy names when it is sent. */
export type UnavailableCopy = { html: string; nonce: string };

const isCopy = (value: unknown): value is UnavailableCopy =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as { html?: unknown }).html === 'string' &&
  typeof (value as { nonce?: unknown }).nonce === 'string';

export type UnavailableCopies = {
  keep: (hostname: string, copy: UnavailableCopy) => void;
  take: (hostname: string) => Promise<UnavailableCopy | undefined>;
  /** Whether this process should draw the host's copy again (`UNAVAILABLE_COPY_EVERY_MS`) — and, asked, it will. */
  due: (hostname: string) => boolean;
};

export const createUnavailableCopies = (redis?: RedisConnection): UnavailableCopies => {
  const kept = new Map<string, UnavailableCopy>();
  const drawnAt = new Map<string, number>();
  const keyOf = (hostname: string): string => `${redis ? redisPrefixOf(redis) : ''}unavailable-copy:${hostname}`;

  return {
    keep: (hostname, copy) => {
      kept.set(hostname, copy);
      drawnAt.set(hostname, Date.now());
      if (redis) {
        Promise.resolve()
          .then(() =>
            redisClientOf(redis, 'The unavailable pages').set(
              keyOf(hostname),
              JSON.stringify(copy),
              'EX',
              UNAVAILABLE_COPY_TTL_S
            )
          )
          .catch((error: unknown) => {
            serverLog.warn('SSR', `The unavailable page of ${hostname} was kept in this process alone`, error);
          });
      }
    },
    take: async hostname => {
      const here = kept.get(hostname);
      if (here !== undefined || !redis) {
        return here;
      }

      const shared = await Promise.resolve()
        .then(() => redisClientOf(redis, 'The unavailable pages').get(keyOf(hostname)))
        .catch(() => null);

      let read: unknown;
      try {
        read = shared === null ? undefined : JSON.parse(shared);
      } catch {
        read = undefined;
      }

      return isCopy(read) ? read : undefined;
    },
    due: hostname => {
      const last = drawnAt.get(hostname) ?? 0;
      if (Date.now() - last < UNAVAILABLE_COPY_EVERY_MS) {
        return false;
      }

      drawnAt.set(hostname, Date.now());

      return true;
    }
  };
};

/**
 * The host's kept copy of its unavailable page, sent in the place of what the server could not draw — the space
 * unresolved, unread — with a 503, kept by nobody, never indexed, said as the server's own stand-in (`platform`), and
 * its scripts named by the nonce they were drawn with. Nothing sent where no copy is kept: the failure goes on as it was.
 */
export const standInFor = async (
  req: SSRRequest,
  res: SSRResponseHelpers,
  copies: UnavailableCopies,
  security: SSRPageSecurityConfig | undefined
): Promise<boolean> => {
  const copy = await copies.take(req.hostname);
  if (!copy) {
    return false;
  }

  res.setStatus(503);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Retry-After', String(UNAVAILABLE_RETRY_AFTER_S));
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader(UNAVAILABLE_RESPONSE_HEADER, 'platform');
  sendScriptPolicy(res, security, copy.nonce, req.ctx.spaceDeployment);
  res.send(copy.html);

  return true;
};
