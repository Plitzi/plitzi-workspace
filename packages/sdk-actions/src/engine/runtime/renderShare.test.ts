import { describe, expect, it, vi } from 'vitest';

import { createRenderShare } from './renderShare';
import { redisRenderStoreOf } from '../redisStores';

import type { RenderShareStore } from './renderShare';
import type { RedisConnection } from '@plitzi/sdk-kernel/redis';

const deferred = () => {
  let resolve!: (value: unknown) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<unknown>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
};

describe('createRenderShare', () => {
  /** The whole point: a thousand visitors of one URL are one run, not a thousand identical ones. */
  it('answers everyone waiting on the same key from one run', async () => {
    const share = createRenderShare();
    const gate = deferred();
    const produce = vi.fn(() => gate.promise);

    const all = Promise.all([1, 2, 3].map(() => share.run('k', 0, produce)));
    gate.resolve({ ok: true });

    expect(await all).toEqual([{ ok: true }, { ok: true }, { ok: true }]);
    expect(produce).toHaveBeenCalledTimes(1);
  });

  /**
   * A visitor who gave up — a refresh superseded, a browser closed — stops waiting at once. The run goes on for the
   * others joined to it, and stops only when nobody is left waiting.
   */
  it('stops the run only when every caller waiting on it has stopped', async () => {
    const share = createRenderShare();
    const gate = deferred();
    let stop: AbortSignal | undefined;
    const produce = vi.fn((signal: AbortSignal) => {
      stop = signal;

      return gate.promise;
    });
    const first = new AbortController();
    const second = new AbortController();

    const gaveUp = share.run('k', 0, produce, first.signal);
    const stayed = share.run('k', 0, produce, second.signal);
    first.abort();

    await expect(gaveUp).rejects.toThrow(/aborted/);
    expect(stop?.aborted, 'one visitor leaving stopped the others’ answer').toBe(false);

    gate.resolve({ ok: true });
    expect(await stayed).toEqual({ ok: true });

    const gate2 = deferred();
    const alone = new AbortController();
    const lonely = share.run(
      'j',
      0,
      (signal: AbortSignal) => {
        stop = signal;

        return gate2.promise;
      },
      alone.signal
    );
    alone.abort();

    await expect(lonely).rejects.toThrow(/aborted/);
    expect(stop?.aborted, 'a run nobody waits for went on').toBe(true);
  });

  it('keeps nothing once the run is over, unless a TTL says to', async () => {
    const share = createRenderShare();
    const produce = vi.fn(() => Promise.resolve({ n: produce.mock.calls.length }));

    await share.run('k', 0, produce);
    await share.run('k', 0, produce);

    expect(produce).toHaveBeenCalledTimes(2);
    expect(share.size()).toBe(0);
  });

  it('reuses the answer for as long as the TTL allows, and runs again after', async () => {
    let now = 1_000;
    const share = createRenderShare({ now: () => now });
    const produce = vi.fn(() => Promise.resolve({ at: now }));

    expect(await share.run('k', 500, produce)).toEqual({ at: 1_000 });
    now = 1_400;
    expect(await share.run('k', 500, produce), 'the window was still open').toEqual({ at: 1_000 });
    now = 1_600;
    expect(await share.run('k', 500, produce)).toEqual({ at: 1_600 });

    expect(produce).toHaveBeenCalledTimes(2);
  });

  it('keeps the keys apart', async () => {
    const share = createRenderShare();
    const produce = vi.fn((value: string) => Promise.resolve(value));

    const [a, b] = await Promise.all([share.run('a', 0, () => produce('a')), share.run('b', 0, () => produce('b'))]);

    expect([a, b]).toEqual(['a', 'b']);
  });

  /** A failure is shared with whoever was waiting — they would have failed too — and kept for nobody: an outage
   *  that lasted a second must not answer for a minute. */
  it('fails everyone in flight and remembers nothing', async () => {
    const share = createRenderShare();
    const gate = deferred();
    const produce = vi.fn(() => gate.promise);

    const joined = [share.run('k', 60_000, produce), share.run('k', 60_000, produce)];
    gate.reject(new Error('no route to host'));

    await expect(Promise.all(joined)).rejects.toThrow('no route to host');
    expect(share.size()).toBe(0);

    await share.run('k', 60_000, () => Promise.resolve('second chance'));
    expect(produce).toHaveBeenCalledTimes(1);
  });
});

/** A store in memory, as the deployment's Redis would keep it: each answer with its own end. */
const memoryStore = (): RenderShareStore & { kept: Map<string, { value: unknown; expiresAt: number }> } => {
  const kept = new Map<string, { value: unknown; expiresAt: number }>();

  return {
    kept,
    get: key => Promise.resolve(kept.get(key)),
    set: (key, value, ttlMs) => {
      kept.set(key, { value, expiresAt: Date.now() + ttlMs });

      return Promise.resolve();
    }
  };
};

/**
 * Kept per process, an answer authored for an hour was computed once a process: eight page servers asked GitHub eight
 * times an hour for one star count (2026-12-06). Shared, a replica that never ran it reads the one another kept.
 */
describe('createRenderShare with a store every replica shares', () => {
  it('reads the answer another replica kept, and runs nothing', async () => {
    const store = memoryStore();
    const first = createRenderShare({ store });
    const second = createRenderShare({ store });
    const produce = vi.fn(() => Promise.resolve({ stars: 1200 }));

    expect(await first.run('stars', 3_600_000, produce)).toEqual({ stars: 1200 });
    await vi.waitFor(() => {
      expect(store.kept.has('stars')).toBe(true);
    });
    expect(await second.run('stars', 3_600_000, produce)).toEqual({ stars: 1200 });
    expect(produce).toHaveBeenCalledTimes(1);
  });

  it('keeps a shared answer here only until its own end, not a fresh window of its own', async () => {
    let now = 10_000;
    const store = memoryStore();
    store.kept.set('k', { value: 'kept', expiresAt: 12_000 });
    const share = createRenderShare({ store, now: () => now });

    expect(await share.run('k', 60_000, () => Promise.resolve('fresh'))).toBe('kept');
    now = 12_500;
    store.kept.delete('k');
    expect(await share.run('k', 60_000, () => Promise.resolve('fresh'))).toBe('fresh');
  });

  it('runs here when the store cannot answer, and never keeps a failure there', async () => {
    const set = vi.fn(() => Promise.resolve());
    const share = createRenderShare({ store: { get: () => Promise.reject(new Error('Redis down')), set } });

    expect(await share.run('k', 60_000, () => Promise.resolve('here'))).toBe('here');
    await expect(share.run('broken', 60_000, () => Promise.reject(new Error('no route')))).rejects.toThrow('no route');
    await vi.waitFor(() => {
      expect(set).toHaveBeenCalledTimes(1);
    });
    expect(set).toHaveBeenCalledWith('k', 'here', 60_000);
  });

  it('leaves the store alone for an answer the author did not ask to reuse', async () => {
    const store = { get: vi.fn(() => Promise.resolve(undefined)), set: vi.fn(() => Promise.resolve()) };
    const share = createRenderShare({ store });

    await share.run('k', 0, () => Promise.resolve('once'));
    expect(store.get).not.toHaveBeenCalled();
    expect(store.set).not.toHaveBeenCalled();
  });
});

describe('redisRenderStoreOf', () => {
  const connection = (client: object | undefined): RedisConnection =>
    ({ client: () => client, prefix: 'plitzi:' }) as unknown as RedisConnection; // The two members the store reads.

  it('keeps an answer with its end under the render prefix, in whole seconds, and reads it back', async () => {
    const values = new Map<string, string>();
    const set = vi.fn((key: string, value: string) => {
      values.set(key, value);

      return Promise.resolve('OK');
    });
    const store = redisRenderStoreOf(
      connection({ get: (key: string) => Promise.resolve(values.get(key) ?? null), set })
    );

    await store.set('abc', { stars: 3 }, 1_500);
    expect(set).toHaveBeenCalledWith(expect.stringMatching(/render:abc$/), expect.any(String), 'EX', 2);
    expect(await store.get('abc')).toMatchObject({ value: { stars: 3 }, expiresAt: expect.any(Number) as number });
  });

  it('answers nothing, and keeps nothing, while Redis is not connected', async () => {
    const store = redisRenderStoreOf(connection(undefined));

    await store.set('abc', 1, 1_000);
    expect(await store.get('abc')).toBeUndefined();
  });
});
