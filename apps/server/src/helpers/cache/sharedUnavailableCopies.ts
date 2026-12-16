import { redisClientOf, redisPrefixOf } from '@plitzi/sdk-kernel/redis';

import type { CacheFilter } from '../../types';
import type { RedisConnection } from '@plitzi/sdk-kernel/redis';

/** How long a copy of a host's unavailable page is kept where the deployment shares it, in seconds: an outage, and more. */
export const UNAVAILABLE_COPY_TTL_S = 30 * 24 * 3600;

/** A copy as drawn: the page, and the nonce its scripts were drawn with — what its Content-Security-Policy names when it is sent. */
export type UnavailableCopy = { html: string; nonce: string };

/** What a copy was drawn of: what `server.cache.invalidate` drops it by, as it drops the pages of the same space. */
export type UnavailableCopyFacts = { spaceId: number; environment: string };

export type KeptUnavailableCopy = UnavailableCopy & UnavailableCopyFacts;

/**
 * Whether `filter` names a copy of `hostname` drawn of `facts`. A filter on a tenant names none: a copy is the host's,
 * drawn of the space every tenant's pages are drawn of, and a business's data changing changes none of it.
 */
export const copyNamedBy = (filter: CacheFilter, hostname: string, facts: UnavailableCopyFacts): boolean =>
  filter.tenant === undefined &&
  (filter.spaceId === undefined || filter.spaceId === facts.spaceId) &&
  (filter.environment === undefined || filter.environment === facts.environment) &&
  (filter.hostname === undefined || filter.hostname === hostname);

export const isKeptCopy = (value: unknown): value is KeptUnavailableCopy => {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const { html, nonce, spaceId, environment } = value as Record<string, unknown>;

  return (
    typeof html === 'string' &&
    typeof nonce === 'string' &&
    typeof spaceId === 'number' &&
    typeof environment === 'string'
  );
};

/**
 * The copies in Redis, filed by space so an invalidation finds them — KEYS[1] is the prefix, its hash tag landing every
 * key on one node of a Redis Cluster:
 * - `copy:<host>`, the copy, as JSON with the space and environment it was drawn of, for `UNAVAILABLE_COPY_TTL_S`;
 * - `space:<spaceId>`, the hosts with a copy of that space, and `spaces`, the spaces that have any.
 */
const KEEP = `
local prefix, host, value, space, ttl = KEYS[1], ARGV[1], ARGV[2], ARGV[3], tonumber(ARGV[4])
redis.call('SET', prefix .. 'copy:' .. host, value, 'EX', ttl)
redis.call('SADD', prefix .. 'space:' .. space, host)
redis.call('EXPIRE', prefix .. 'space:' .. space, ttl)
redis.call('SADD', prefix .. 'spaces', space)
return 1
`;

// The copies of the spaces named (every one with a copy when none is), kept to an environment and a host when the
// filter names them. A host whose copy is gone, unreadable or another space's now leaves that space's list.
const DROP = `
local prefix, space, environment, host = KEYS[1], ARGV[1], ARGV[2], ARGV[3]
local spaces
if space ~= '' then spaces = { space } else spaces = redis.call('SMEMBERS', prefix .. 'spaces') end
local count = 0
for _, id in ipairs(spaces) do
  local list = prefix .. 'space:' .. id
  for _, at in ipairs(redis.call('SMEMBERS', list)) do
    if host == '' or at == host then
      local raw = redis.call('GET', prefix .. 'copy:' .. at)
      local ok, copy = false, nil
      if raw then ok, copy = pcall(cjson.decode, raw) end
      if not ok or type(copy) ~= 'table' then
        if raw then redis.call('DEL', prefix .. 'copy:' .. at) end
        redis.call('SREM', list, at)
      elseif tostring(copy.spaceId) ~= id then
        redis.call('SREM', list, at)
      elseif environment == '' or copy.environment == environment then
        count = count + redis.call('DEL', prefix .. 'copy:' .. at)
        redis.call('SREM', list, at)
      end
    end
  end
  if redis.call('SCARD', list) == 0 then redis.call('SREM', prefix .. 'spaces', id) end
end
return count
`;

export type SharedUnavailableCopies = {
  keep: (hostname: string, copy: KeptUnavailableCopy) => Promise<void>;
  take: (hostname: string) => Promise<KeptUnavailableCopy | undefined>;
  /** Drops the copies `filter` names (every one without one) and says how many. */
  drop: (filter?: CacheFilter) => Promise<number>;
};

/**
 * The copies of the hosts' unavailable pages every replica shares, in the deployment's Redis: what a page server keeps
 * of them (`UnavailableCopies`), and what an invalidation of the pages drops with them (`redisCacheSharing`) — a page
 * removed, changed or its space deleted is never stood in by the copy drawn before.
 */
export const sharedUnavailableCopiesOf = (redis: RedisConnection): SharedUnavailableCopies => {
  const client = () => redisClientOf(redis, 'The unavailable pages');
  const prefix = () => `${redisPrefixOf(redis)}{unavailable}:`;

  return {
    keep: async (hostname, copy) => {
      await client().eval(
        KEEP,
        1,
        prefix(),
        hostname,
        JSON.stringify(copy),
        String(copy.spaceId),
        UNAVAILABLE_COPY_TTL_S
      );
    },
    take: async hostname => {
      const raw = await client().get(`${prefix()}copy:${hostname}`);
      let read: unknown;
      try {
        read = raw === null ? undefined : JSON.parse(raw);
      } catch {
        read = undefined;
      }

      return isKeptCopy(read) ? read : undefined;
    },
    drop: async (filter: CacheFilter = {}) => {
      if (filter.tenant !== undefined) {
        return 0;
      }

      const count = await client().eval(
        DROP,
        1,
        prefix(),
        filter.spaceId === undefined ? '' : String(filter.spaceId),
        filter.environment ?? '',
        filter.hostname ?? ''
      );

      return typeof count === 'number' ? count : 0;
    }
  };
};
