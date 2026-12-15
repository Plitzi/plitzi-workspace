import { describe, expect, it, vi } from 'vitest';

import { EMPTY_SCHEMA } from '@plitzi/sdk-shared/schema';

import { HELD_CHECKED_MS, withHeldDocuments } from './heldDocuments';

import type { RedisClient, RedisConnection } from '../redis';
import type { SpaceAdapter } from '../types';
import type { OfflineDataRaw } from '@plitzi/sdk-shared';
import type { WorkingPlace } from '@plitzi/sdk-shared/branches';

const documentOf = (title: string): OfflineDataRaw => ({
  schema: EMPTY_SCHEMA.schema,
  // What tells one read from another: the stylesheet it was read with.
  style: { ...EMPTY_SCHEMA.style, cache: title }
});

/** A space whose document and version a test moves by hand, counting the reads. */
const spaceOf = () => {
  const state = { version: 'v1' as string | undefined, title: 'first' };
  const document = vi.fn((spaceId: number, place: WorkingPlace, revision?: number) =>
    Promise.resolve(
      documentOf(
        `${state.title}:${String(spaceId)}:${place.environment}${place.branch ? `/${place.branch}` : ''}:${String(revision ?? 0)}`
      )
    )
  );
  const version = vi.fn(() => Promise.resolve(state.version));

  return { state, document, version, space: { document, version } satisfies SpaceAdapter };
};

describe('withHeldDocuments', () => {
  it('answers the same parsed document while its version holds, reading it once', async () => {
    const { space, document } = spaceOf();
    const held = withHeldDocuments(space);

    const first = await held.document(1, { environment: 'production' });
    const second = await held.document(1, { environment: 'production' });

    expect(second).toBe(first);
    expect(document).toHaveBeenCalledTimes(1);
  });

  it('reads the document again once its version moves', async () => {
    const { space, state, document } = spaceOf();
    const held = withHeldDocuments(space);
    await held.document(1, { environment: 'production' });

    state.version = 'v2';
    state.title = 'edited';

    expect(await held.document(1, { environment: 'production' })).toMatchObject({
      style: { cache: 'edited:1:production:0' }
    });
    expect(document).toHaveBeenCalledTimes(2);
  });

  // A branch's documents read under its environment's key were the environment's: both are in the key.
  it('holds a branch apart from the environment it was made from', async () => {
    const { space, document } = spaceOf();
    const held = withHeldDocuments(space);

    const draft = await held.document(1, { environment: 'main' });
    const branch = await held.document(1, { environment: 'main', branch: 'menu' });

    expect(draft).not.toEqual(branch);
    expect(document).toHaveBeenCalledTimes(2);
  });

  it('holds each space, environment and revision apart', async () => {
    const { space, document } = spaceOf();
    const held = withHeldDocuments(space);

    await held.document(1, { environment: 'production' });
    await held.document(1, { environment: 'production' }, 3);
    await held.document(1, { environment: 'main' });
    await held.document(2, { environment: 'production' });

    expect(document).toHaveBeenCalledTimes(4);
  });

  it('answers no document where the version says there is none, and forgets the one it held', async () => {
    const { space, state, document } = spaceOf();
    const held = withHeldDocuments(space);
    await held.document(1, { environment: 'production' });

    state.version = undefined;

    expect(await held.document(1, { environment: 'production' })).toBeUndefined();
    state.version = 'v1';
    await held.document(1, { environment: 'production' });
    expect(document).toHaveBeenCalledTimes(2);
  });

  it('shares one read among the requests that arrive while it is in flight', async () => {
    const { space, document } = spaceOf();
    const held = withHeldDocuments(space);

    const [a, b] = await Promise.all([
      held.document(1, { environment: 'production' }),
      held.document(1, { environment: 'production' })
    ]);

    expect(a).toBe(b);
    expect(document).toHaveBeenCalledTimes(1);
  });

  it('keeps no failed read: the next request reads again', async () => {
    const { space, document } = spaceOf();
    document.mockRejectedValueOnce(new Error('the store is down'));
    const held = withHeldDocuments(space);

    await expect(held.document(1, { environment: 'production' })).rejects.toThrow('the store is down');
    expect(await held.document(1, { environment: 'production' })).toBeDefined();
    expect(document).toHaveBeenCalledTimes(2);
  });

  // The version is asked of the space's store on every request: that store gone, a space failed every page it had
  // already drawn, though the document was right here.
  it('answers the document it holds while its version cannot be read, and asks again on the next request', async () => {
    const { space, version, document } = spaceOf();
    const held = withHeldDocuments(space);
    const first = await held.document(1, { environment: 'production' });
    version.mockRejectedValueOnce(new Error('the store is down'));

    expect(await held.document(1, { environment: 'production' })).toBe(first);
    expect(await held.document(1, { environment: 'production' })).toBe(first);
    expect(version).toHaveBeenCalledTimes(3);
    expect(document).toHaveBeenCalledTimes(1);
  });

  it('fails as its version does when it holds nothing for it', async () => {
    const { space, version } = spaceOf();
    version.mockRejectedValueOnce(new Error('the store is down'));

    await expect(withHeldDocuments(space).document(1, { environment: 'production' })).rejects.toThrow(
      'the store is down'
    );
  });

  it('holds at most its bytes, dropping the document read longest ago', async () => {
    const { space, document } = spaceOf();
    const size = JSON.stringify(documentOf('first:1:production:0')).length;
    // Room for three documents of this size.
    const held = withHeldDocuments(space, { maxBytes: size * 3 + 10 });

    for (const spaceId of [1, 2, 3]) {
      await held.document(spaceId, { environment: 'production' });
    }
    // The first is read again, so the second is now the one read longest ago.
    await held.document(1, { environment: 'production' });
    await held.document(4, { environment: 'production' });
    document.mockClear();

    await held.document(1, { environment: 'production' });
    expect(document).not.toHaveBeenCalled();
    await held.document(2, { environment: 'production' });
    expect(document).toHaveBeenCalledTimes(1);
  });

  // What a request asks before it knows it renders — the audiences a page is kept by: never a read, never a document of
  // another version.
  // It asked the store what the space was at on every page served from the cache: two reads a hit, and every hit
  // waited the store's whole timeout while it was gone.
  it('answers what it holds, its version asked lately, asking nothing', async () => {
    vi.useFakeTimers();
    const { space, version, document } = spaceOf();
    const held: SpaceAdapter = withHeldDocuments(space);

    expect(await held.held?.(1, { environment: 'production' })).toBeUndefined();

    const first = await held.document?.(1, { environment: 'production' });
    const asked = version.mock.calls.length;

    expect(await held.held?.(1, { environment: 'production' })).toBe(first);

    vi.advanceTimersByTime(HELD_CHECKED_MS + 1);

    expect(await held.held?.(1, { environment: 'production' })).toBeUndefined();
    expect(version).toHaveBeenCalledTimes(asked);
    expect(document).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('is the same holder for the same space, and holds a holder no further', () => {
    const { space } = spaceOf();
    const held = withHeldDocuments(space);

    expect(withHeldDocuments(space)).toBe(held);
    expect(withHeldDocuments(held)).toBe(held);
    const copy = { ...held, data: () => Promise.resolve({}) };
    expect(withHeldDocuments(copy)).toBe(copy);
  });

  it('leaves a space without a version as it is: its document is asked every time', () => {
    const document = () => Promise.resolve(documentOf('plain'));
    const space: SpaceAdapter = { document };

    expect(withHeldDocuments(space)).toBe(space);
  });

  // Each process held its own: a replica just started — a deploy, the autoscaler — read every document from the store
  // again, and one started while the store was gone had none.
  describe('shared through the deployment’s Redis', () => {
    const redisOf = (): RedisConnection & { kept: Map<string, string> } => {
      const kept = new Map<string, string>();
      const client = {
        get: (key: string) => Promise.resolve(kept.get(key) ?? null),
        set: (key: string, value: string) => Promise.resolve(void kept.set(key, value))
      } as unknown as RedisClient; // The two calls the holder makes of a client.

      return { kept, client: () => client, prefix: 'test:' };
    };

    it('is read from the store once for every process, by its version', async () => {
      const redis = redisOf();
      const one = spaceOf();
      const read = await withHeldDocuments(one.space, { redis }).document(1, { environment: 'production' });
      await vi.waitFor(() => {
        expect([...redis.kept.keys()].sort()).toEqual([
          'test:space-document:1:production:0:v1',
          'test:space-version:1:production:0'
        ]);
      });

      const other = spaceOf();
      other.document.mockRejectedValue(new Error('the store is gone'));

      expect(await withHeldDocuments(other.space, { redis }).document(1, { environment: 'production' })).toEqual(read);
      expect(other.document).not.toHaveBeenCalled();
    });

    // A replica started while the space's store was gone held nothing, and could not ask what the space was at to find
    // it in Redis: every page of a draft failed there, however many other processes had read it.
    it('is the space as the deployment last read it, for a process that cannot ask its version', async () => {
      const redis = redisOf();
      const one = spaceOf();
      const read = await withHeldDocuments(one.space, { redis }).document(1, { environment: 'main' });
      await vi.waitFor(() => {
        expect(redis.kept.get('test:space-version:1:main:0')).toBe('v1');
        expect(redis.kept.has('test:space-document:1:main:0:v1')).toBe(true);
      });

      const started = spaceOf();
      started.version.mockRejectedValue(new Error('the store is gone'));
      const holder = withHeldDocuments(started.space, { redis });

      expect(await holder.document(1, { environment: 'main' })).toEqual(read);
      expect(await holder.document(1, { environment: 'main' })).toEqual(read);
      expect(started.document).not.toHaveBeenCalled();
      // Another space, environment or revision is none of it.
      await expect(holder.document(1, { environment: 'production' })).rejects.toThrow('the store is gone');

      // The store back, at a version past it: that one is read.
      started.version.mockResolvedValue('v2');
      started.state.title = 'second';

      expect(await holder.document(1, { environment: 'main' })).toEqual(documentOf('second:1:main:0'));
    });

    it('is read from the store when Redis holds none of this version, or is not connected', async () => {
      const redis = redisOf();
      const { space, state, document } = spaceOf();
      const held = withHeldDocuments(space, { redis });
      await held.document(1, { environment: 'production' });
      state.version = 'v2';
      await held.document(1, { environment: 'production' });

      expect(document).toHaveBeenCalledTimes(2);

      const unconnected = spaceOf();
      await withHeldDocuments(unconnected.space, { redis: { client: () => undefined } }).document(1, {
        environment: 'production'
      });

      expect(unconnected.document).toHaveBeenCalledTimes(1);
    });
  });
});
