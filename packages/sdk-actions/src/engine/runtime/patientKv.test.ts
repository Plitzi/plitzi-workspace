import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createMemoryKv } from './memoryKv';
import { STORE_WAITS_MS, patientKv, patientSwap } from './patientKv';

import type { ActionKvAdapter } from '../types';

const away = () => Object.assign(new Error('The store needs Redis, which is not connected'), { code: 'ECONNREFUSED' });
const PATIENCE = STORE_WAITS_MS.reduce<number>((sum, wait) => sum + wait, 0);

/** A store that refuses with `refusal` until `comeBack`. */
const flaky = (refusal: () => Error = away) => {
  const memory = createMemoryKv();
  let gone = true;
  let asked = 0;
  const tried = <T>(command: () => Promise<T>): Promise<T> => {
    asked += 1;

    return gone ? Promise.reject(refusal()) : command();
  };
  const store: ActionKvAdapter = {
    get: key => tried(() => memory.get(key)),
    set: (...args) => tried(() => memory.set(...args)),
    delete: key => tried(() => memory.delete(key)),
    increment: (...args) => tried(() => memory.increment(...args)),
    swap: (...args) => tried(() => memory.swap(...args))
  };

  return {
    store,
    asked: () => asked,
    leave: () => (gone = true),
    comeBack: () => (gone = false)
  };
};

describe('patientKv', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('answers a command the store paused under, once it is back', async () => {
    const { store, comeBack } = flaky();
    const kv = patientKv(store);
    const counted = kv.increment('hits', 1);
    await vi.advanceTimersByTimeAsync(2_900);
    comeBack();
    await vi.advanceTimersByTimeAsync(2_100);

    await expect(counted).resolves.toBe(1);
  });

  it('goes on at once when the store says it is back, without waiting the pause out', async () => {
    const { store, comeBack } = flaky();
    let answersAgain: () => void = () => undefined;
    const back = vi.fn(() => new Promise<void>(resolve => (answersAgain = resolve)));
    const kept = patientKv({ ...store, back }).set('seen', '1');
    await vi.advanceTimersByTimeAsync(1_300);
    comeBack();
    answersAgain();

    await vi.advanceTimersByTimeAsync(0);
    await expect(kept).resolves.toBeUndefined();
  });

  it('gives a store that stays away up after its waits, with its own error, and asks no more', async () => {
    const { store, asked } = flaky();
    const read = expect(patientKv(store).get('seen')).rejects.toThrow('not connected');
    await vi.advanceTimersByTimeAsync(PATIENCE);
    await read;
    const times = asked();
    await vi.advanceTimersByTimeAsync(PATIENCE);

    expect(times).toBe(STORE_WAITS_MS.length + 1);
    expect(asked()).toBe(times);
  });

  it('never asks for ever when the store says it is back and still refuses', async () => {
    const { store, asked } = flaky();

    await expect(patientKv({ ...store, back: () => Promise.resolve() }).get('seen')).rejects.toThrow('not connected');
    expect(asked()).toBe(STORE_WAITS_MS.length + 1);
  });

  it('waits for an outage once, not once a command, and waits again for the next one', async () => {
    const { store, asked, comeBack, leave } = flaky();
    const kv = patientKv(store);
    const first = expect(kv.get('seen')).rejects.toThrow('not connected');
    await vi.advanceTimersByTimeAsync(PATIENCE);
    await first;
    const times = asked();
    await expect(kv.get('seen')).rejects.toThrow('not connected');
    expect(asked()).toBe(times + 1);

    comeBack();
    await kv.set('seen', 'yes');
    leave();
    const again = kv.get('seen');
    await vi.advanceTimersByTimeAsync(200);
    comeBack();
    await vi.advanceTimersByTimeAsync(PATIENCE);
    await expect(again).resolves.toBe('yes');
  });

  it('asks a command that may have been done again only when doing it twice changes nothing', async () => {
    const unanswered = () => new Error('Command timed out');
    const { store, asked, comeBack } = flaky(unanswered);
    const kv = patientKv(store);

    await expect(kv.increment('hits', 1)).rejects.toThrow('timed out');
    await expect(kv.swap('claim', undefined, 'me')).rejects.toThrow('timed out');
    expect(asked()).toBe(2);

    const read = kv.get('hits');
    await vi.advanceTimersByTimeAsync(100);
    comeBack();
    await vi.advanceTimersByTimeAsync(100);
    await expect(read).resolves.toBeUndefined();
  });

  it('leaves an error that is no outage as it is', async () => {
    const { store, asked } = flaky(() => new Error('ERR value is not an integer'));

    await expect(patientKv(store).get('hits')).rejects.toThrow('not an integer');
    expect(asked()).toBe(1);
  });

  it('takes a key once the store is back', async () => {
    const { store, comeBack } = flaky();
    const taken = patientSwap(store)('claim', undefined, 'me', 5);
    await vi.advanceTimersByTimeAsync(100);
    comeBack();
    await vi.advanceTimersByTimeAsync(200);

    await expect(taken).resolves.toBe(true);
  });
});
