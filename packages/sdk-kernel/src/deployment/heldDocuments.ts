import { promisify } from 'node:util';
import { brotliCompress, brotliDecompress, constants } from 'node:zlib';

import { redisPrefixOf } from '../redis';

import type { RedisConnection } from '../redis';
import type { SpaceAdapter } from '../types';
import type { OfflineDataRaw } from '@plitzi/sdk-shared';
import type { WorkingPlace } from '@plitzi/sdk-shared/branches';

const compress = promisify(brotliCompress);
const decompress = promisify(brotliDecompress);

/**
 * What one process holds of space documents at most, in bytes — measured as the text a document is: the ones being
 * served, those read longest ago giving way first. A space's document is ten kilobytes or several megabytes, so a count
 * held either too few of the small or too much of the large.
 */
export const HELD_BYTES = 64 * 1024 * 1024;

/**
 * How long a document stays in the deployment's Redis, in seconds. Kept by version, so a copy is never one of another;
 * the time only gives back the memory of the versions nobody asks for any more — and of a shape a new build reads
 * otherwise, which a deployment drops as it starts.
 */
export const SHARED_DOCUMENT_TTL_S = 3600;

export type HeldDocumentsOptions = {
  /** What one process holds at most, in bytes. Default {@link HELD_BYTES}. */
  maxBytes?: number;
  /**
   * The deployment's Redis: a document read here is put there by its version, and a process that does not hold it —
   * a replica just started, one the autoscaler added — takes it from there before asking the space's store. So the
   * store is asked once per version for the whole deployment, and a replica started while it is gone still has what
   * Redis keeps: beside each document, the version its space was last read at, for when that cannot be asked.
   */
  redis?: RedisConnection;
};

/**
 * How long a document's version, once asked, is taken for the version the space is at without asking again — by what
 * reads none (`held`): what a page served from the cache asks for its audiences, which asked the store on every hit.
 */
export const HELD_CHECKED_MS = 5000;

type Held = { version: string; data: Promise<OfflineDataRaw | undefined>; bytes: number; checkedAt: number };

/** The document's text in Redis, compressed: brotli as base64, a client that writes strings. */
const sharedRead = async (redis: RedisConnection, key: string): Promise<OfflineDataRaw | undefined> => {
  const stored = await redis.client()?.get(key);
  if (!stored) {
    return undefined;
  }

  return JSON.parse((await decompress(Buffer.from(stored, 'base64'))).toString('utf-8')) as OfflineDataRaw;
};

/** The version a space was last read at, kept as the documents are: what a process asks when the store cannot say. */
const lastVersionRead = async (redis: RedisConnection, key: string): Promise<string | undefined> =>
  (await redis.client()?.get(key)) ?? undefined;

const sharedWrite = async (redis: RedisConnection, key: string, data: OfflineDataRaw): Promise<void> => {
  const client = redis.client();
  if (!client) {
    return;
  }

  const packed = await compress(Buffer.from(JSON.stringify(data), 'utf-8'), {
    params: { [constants.BROTLI_PARAM_QUALITY]: 5 }
  });
  await client.set(key, packed.toString('base64'), 'EX', SHARED_DOCUMENT_TTL_S);
};

/** Each space's holder, so every part of a server reading the same space shares what it holds. */
const holders = new WeakMap<SpaceAdapter, SpaceAdapter>();
/** The documents already held: a space copied from a holder (`{ ...held, data }`) keeps holding through them. */
const heldReads = new WeakSet<NonNullable<SpaceAdapter['document']>>();

// A place is an environment and, apart, a branch of it: both in the key, so a branch never reads its environment's.
// A place keyed as `placeKey` (`@plitzi/sdk-shared/branches`) keys it — the kernel imports only types (D3): an
// environment alone keys as it always has, a branch of it as `main/<name>`.
const keyOf = (spaceId: number, { environment, branch }: WorkingPlace, revision?: number): string =>
  `${String(spaceId)}:${branch === undefined ? environment : `${environment}/${branch}`}:${String(revision ?? 0)}`;

const heldDocuments = (
  readStore: NonNullable<SpaceAdapter['document']>,
  versionOf: NonNullable<SpaceAdapter['version']>,
  { maxBytes = HELD_BYTES, redis }: HeldDocumentsOptions
): Required<Pick<SpaceAdapter, 'document' | 'held'>> => {
  /**
   * The document at `version`: what the deployment's Redis keeps of it, else the space's store — put in Redis for the
   * next process. Redis is a cache: one that does not answer, or answers what cannot be read, is asked past.
   */
  const sharedKeyOf = (key: string, version: string): string =>
    `${redis ? redisPrefixOf(redis) : ''}space-document:${key}:${version}`;
  const lastVersionKeyOf = (key: string): string => `${redis ? redisPrefixOf(redis) : ''}space-version:${key}`;

  const read = async (
    spaceId: number,
    place: WorkingPlace,
    revision: number | undefined,
    version: string
  ): Promise<OfflineDataRaw | undefined> => {
    if (!redis) {
      return readStore(spaceId, place, revision);
    }

    const key = keyOf(spaceId, place, revision);
    const client = redis.client();
    void client?.set(lastVersionKeyOf(key), version, 'EX', SHARED_DOCUMENT_TTL_S).catch(() => undefined);
    const shared = await sharedRead(redis, sharedKeyOf(key, version)).catch(() => undefined);
    if (shared) {
      return shared;
    }

    const data = await readStore(spaceId, place, revision);
    if (data) {
      void sharedWrite(redis, sharedKeyOf(key, version), data).catch(() => undefined);
    }

    return data;
  };

  /**
   * What the deployment's Redis keeps of the space at the version it was last read at — for a process that holds
   * nothing of it while its store cannot say what it is at (started while the store is gone): the space as the
   * deployment last served it, rather than no page. None when Redis keeps neither.
   */
  const lastServed = async (key: string): Promise<{ version: string; data: OfflineDataRaw } | undefined> => {
    if (!redis) {
      return undefined;
    }

    const version = await lastVersionRead(redis, lastVersionKeyOf(key)).catch(() => undefined);
    const data = version ? await sharedRead(redis, sharedKeyOf(key, version)).catch(() => undefined) : undefined;

    return version && data ? { version, data } : undefined;
  };

  // Most recently used last, so the first key is the one read longest ago.
  const held = new Map<string, Held>();
  let bytes = 0;

  const drop = (key: string): void => {
    const entry = held.get(key);
    if (entry) {
      bytes -= entry.bytes;
      held.delete(key);
    }
  };

  const trim = (): void => {
    for (const key of held.keys()) {
      if (bytes <= maxBytes || held.size <= 1) {
        return;
      }

      drop(key);
    }
  };

  const document: NonNullable<SpaceAdapter['document']> = async (spaceId, place, revision) => {
    const key = keyOf(spaceId, place, revision);
    let version: string | undefined;
    try {
      version = await versionOf(spaceId, place, revision);
    } catch (error) {
      // The store that says what the document is at cannot answer: the one held is served as it was, and asked about
      // again on the next request. Failing, a space whose database was gone failed every page it had already drawn.
      const kept = held.get(key);
      if (kept) {
        return kept.data;
      }

      // Nothing held — a process started while the store is gone: the space as the deployment last read it, held.
      const served = await lastServed(key);
      if (!served) {
        throw error;
      }

      const entry: Held = {
        version: served.version,
        data: Promise.resolve(served.data),
        bytes: JSON.stringify(served.data).length,
        checkedAt: Date.now()
      };
      held.set(key, entry);
      bytes += entry.bytes;
      trim();

      return entry.data;
    }

    if (version === undefined) {
      drop(key);

      return undefined;
    }

    const current = held.get(key);
    if (current?.version === version) {
      current.checkedAt = Date.now();
      held.delete(key);
      held.set(key, current);

      return current.data;
    }

    drop(key);
    const data = read(spaceId, place, revision, version);
    const entry: Held = { version, data, bytes: 0, checkedAt: Date.now() };
    held.set(key, entry);
    data.then(
      read => {
        if (held.get(key) === entry) {
          entry.bytes = read ? JSON.stringify(read).length : 0;
          bytes += entry.bytes;
          trim();
        }
      },
      // A read that failed is not kept: the next request reads again rather than being handed the failure.
      () => {
        if (held.get(key) === entry) {
          held.delete(key);
        }
      }
    );

    return data;
  };
  heldReads.add(document);

  // Asks nothing: a document whose version was asked lately, or none.
  const heldNow: NonNullable<SpaceAdapter['held']> = (spaceId, place, revision) => {
    const current = held.get(keyOf(spaceId, place, revision));

    return current && Date.now() - current.checkedAt < HELD_CHECKED_MS ? current.data : Promise.resolve(undefined);
  };

  return { document, held: heldNow };
};

/**
 * The space with its documents held in this process by what they were at (`space.version`): a request asks only whether
 * the document changed and is answered the object already parsed — the same object across requests, never mutated by
 * whoever reads it. A change is read through `document`, and the requests that arrive meanwhile wait for that one read.
 * Given the deployment's Redis, a document is shared there by its version (`HeldDocumentsOptions.redis`).
 * A version that cannot be read — the store gone — answers the document held, when there is one. `held` answers what is
 * held, its version asked within `HELD_CHECKED_MS`, and asks nothing: what a request asks before it knows it renders.
 *
 * A space without `version` (or without `document`) is answered as it is. The same space always gets the same holder,
 * and a holder — or a copy of one — is held no further, so the page server, the actions engine and whatever else reads
 * it share one.
 */
export const withHeldDocuments = <S extends SpaceAdapter>(space: S, options: HeldDocumentsOptions = {}): S => {
  const { document, version } = space;
  if (!document || !version || heldReads.has(document)) {
    return space;
  }

  const existing = holders.get(space);
  if (existing) {
    // The holder made of this very space, which has the same members with `document` held.
    return existing as S;
  }

  const held: S = { ...space, ...heldDocuments(document, version, options) };
  holders.set(space, held);

  return held;
};
