import { TtlCache } from '@plitzi/sdk-kernel/cache';

import { DEFAULT_CACHE_BYTES, DEFAULT_TTL_MS } from './defaults';
import { sizeOfPage } from './pages';
import { createRenderTurns } from '../../modules/ssr/renderTurns';
import { createUnavailableCopies } from '../../modules/ssr/unavailableCopies';

import type { CachedPage } from './pages';
import type { RenderTurns } from '../../modules/ssr/renderTurns';
import type { UnavailableCopies } from '../../modules/ssr/unavailableCopies';
import type { RedisConnection } from '@plitzi/sdk-kernel/redis';

export type ServerCaches = {
  html: TtlCache<CachedPage> | undefined;
  rsc: TtlCache<string> | undefined;
  /**
   * The pages being rendered right now, by key: a request for one of them waits for that render instead of starting
   * its own. Without it a page invalidated by a publish, or expired, was rendered once per visitor who asked for it
   * in the second its render took — on a busy page, tens of renders of the same thing at once.
   */
  rendering: Map<string, Promise<CachedPage | undefined>>;
  /** The renders each space has going in this process, held to its `renderLimit`. */
  turns: RenderTurns;
  /** The copy of each host's unavailable page, for when the space cannot be served (`platformDown`). */
  unavailable: UnavailableCopies;
};

export type ServerCachesOptions = {
  htmlTtlMs?: number;
  rscTtlMs?: number;
  /** What the rendered pages may take, in bytes. */
  htmlBytes?: number;
  /** How long past its TTL a page is served while it is rendered again. */
  staleMs?: number;
  /** The deployment's Redis, where the copies of the unavailable pages are shared. */
  redis?: RedisConnection;
};

const sizeOfString = (value: string): number => value.length;

export const createServerCaches = ({
  htmlTtlMs = DEFAULT_TTL_MS.html,
  rscTtlMs = DEFAULT_TTL_MS.rsc,
  htmlBytes = DEFAULT_CACHE_BYTES.html,
  staleMs = DEFAULT_TTL_MS.stale,
  redis
}: ServerCachesOptions = {}): ServerCaches => ({
  html:
    htmlTtlMs > 0
      ? new TtlCache<CachedPage>(htmlTtlMs, 5000, {
          maxBytes: htmlBytes,
          sizeOf: sizeOfPage,
          staleMs
        })
      : undefined,
  rsc:
    rscTtlMs > 0
      ? new TtlCache<string>(rscTtlMs, 5000, {
          maxBytes: DEFAULT_CACHE_BYTES.rsc,
          sizeOf: sizeOfString
        })
      : undefined,
  rendering: new Map(),
  turns: createRenderTurns(),
  unavailable: createUnavailableCopies(redis)
});

export const destroyServerCaches = ({ html, rsc, rendering }: ServerCaches): void => {
  html?.destroy();
  rsc?.destroy();
  rendering.clear();
};
