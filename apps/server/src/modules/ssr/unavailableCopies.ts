import { serverLog } from '@plitzi/sdk-kernel/log';
import { UNAVAILABLE_RESPONSE_HEADER } from '@plitzi/sdk-shared/navigation';

import { sendContentSecurityPolicy } from './contentSecurityPolicy';
import { UNAVAILABLE_RETRY_AFTER_S } from './unavailable';
import { copyNamedBy, sharedUnavailableCopiesOf } from '../../helpers/cache/sharedUnavailableCopies';

import type { KeptUnavailableCopy, UnavailableCopy } from '../../helpers/cache/sharedUnavailableCopies';
import type { CacheFilter, SSRPageSecurityConfig } from '../../types';
import type { RedisConnection } from '@plitzi/sdk-kernel/redis';
import type { SSRRequest, SSRResponseHelpers } from '@plitzi/sdk-kernel/types';

/** How often this process draws a host's copy again by itself, in ms: each draw is one render. */
export const UNAVAILABLE_COPY_EVERY_MS = 60 * 60 * 1000;

/**
 * The copy of each host's unavailable page this server keeps (`UNAVAILABLE_COPY_PATH`), for when it cannot serve the
 * space — its stores gone (`platformDown`): kept in this process, and in the deployment's Redis for every replica — one
 * started during an outage too. By host: a space that cannot be read is known by nothing else. A copy is kept only of a
 * page that is drawn for `platformDown`, so having one is the space saying it wants it shown — and it goes with the
 * pages of its space (`drop`, from `server.cache.invalidate`): a page removed or changed, or its space deleted, is drawn
 * again by the next visit or not at all, never stood in by what it was.
 */
export type UnavailableCopies = {
  keep: (hostname: string, copy: KeptUnavailableCopy) => void;
  take: (hostname: string) => Promise<UnavailableCopy | undefined>;
  /** Whether this process should draw the host's copy again (`UNAVAILABLE_COPY_EVERY_MS`) — and, asked, it will. */
  due: (hostname: string) => boolean;
  /**
   * Drops what this process holds of the copies `filter` names (every one without one), and says how many: the next
   * page drawn of each host draws its copy again. What Redis holds is dropped by the invalidation that says it
   * (`redisCacheSharing`), once for every replica.
   */
  drop: (filter?: CacheFilter) => number;
};

export const createUnavailableCopies = (redis?: RedisConnection): UnavailableCopies => {
  const kept = new Map<string, KeptUnavailableCopy>();
  const drawnAt = new Map<string, number>();
  const shared = redis ? sharedUnavailableCopiesOf(redis) : undefined;

  return {
    keep: (hostname, copy) => {
      kept.set(hostname, copy);
      drawnAt.set(hostname, Date.now());
      shared?.keep(hostname, copy).catch((error: unknown) => {
        serverLog.warn('SSR', `The unavailable page of ${hostname} was kept in this process alone`, error);
      });
    },
    take: async hostname => {
      const copy = kept.get(hostname) ?? (await shared?.take(hostname).catch(() => undefined));

      return copy && { html: copy.html, nonce: copy.nonce };
    },
    due: hostname => {
      const last = drawnAt.get(hostname) ?? 0;
      if (Date.now() - last < UNAVAILABLE_COPY_EVERY_MS) {
        return false;
      }

      drawnAt.set(hostname, Date.now());

      return true;
    },
    drop: (filter = {}) => {
      let count = 0;
      kept.forEach((copy, hostname) => {
        if (copyNamedBy(filter, hostname, copy)) {
          kept.delete(hostname);
          drawnAt.delete(hostname);
          count++;
        }
      });

      return count;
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
  // Its own address alone for its scripts: a stand-in is sent where the space was not resolved, so no domain's list
  // applies, and a server-wide script-src keeps the SDK — served here — whatever plugins it loses.
  sendContentSecurityPolicy(res, security, copy.nonce, req.ctx.spaceDeployment);
  res.send(copy.html);

  return true;
};
