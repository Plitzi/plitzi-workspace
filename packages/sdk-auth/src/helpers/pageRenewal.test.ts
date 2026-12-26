import { afterEach, describe, expect, it, vi } from 'vitest';

import { pageRenewal } from './pageRenewal';

const withLocks = (request: unknown) =>
  Object.defineProperty(navigator, 'locks', { configurable: true, value: request && { request } });

describe('a renewal of the page’s session', () => {
  afterEach(() => withLocks(undefined));

  it('is one for whoever asks while it is under way, and another once it ended', async () => {
    const renew = vi.fn(() => Promise.resolve({ status: 200 }));
    const [first, second] = await Promise.all([pageRenewal('a', renew), pageRenewal('a', renew)]);
    expect(first).toBe(second);
    expect(renew).toHaveBeenCalledTimes(1);

    await pageRenewal('a', renew);
    expect(renew).toHaveBeenCalledTimes(2);
  });

  it('waits its turn after another tab’s', async () => {
    let turn: () => void = () => undefined;
    const gate = new Promise<void>(resolve => {
      turn = resolve;
    });
    withLocks(async (_name: string, _options: unknown, run: () => Promise<unknown>) => {
      await gate;

      return run();
    });
    const renew = vi.fn(() => Promise.resolve({ status: 200 }));
    const renewal = pageRenewal('b', renew);
    await Promise.resolve();
    expect(renew).not.toHaveBeenCalled();

    turn();
    expect(await renewal).toEqual({ status: 200 });
    expect(renew).toHaveBeenCalledTimes(1);
  });

  it('is made all the same when the other tab never ends, and once only when its own fails', async () => {
    withLocks(() => Promise.reject(new DOMException('timed out', 'TimeoutError')));
    expect(await pageRenewal('c', () => Promise.resolve({ status: 200 }))).toEqual({ status: 200 });

    withLocks((_name: string, _options: unknown, run: () => Promise<unknown>) => run());
    const failing = vi.fn(() => Promise.reject(new Error('no')));
    await expect(pageRenewal('d', failing)).rejects.toThrow('no');
    expect(failing).toHaveBeenCalledTimes(1);
  });
});
