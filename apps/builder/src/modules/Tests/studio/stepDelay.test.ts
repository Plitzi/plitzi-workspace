import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { pauseBefore } from './stepDelay';

describe('the pause between two steps', () => {
  beforeEach(() => void vi.useFakeTimers());

  afterEach(() => void vi.useRealTimers());

  const ended = async (pause: Promise<void>) => {
    const done = vi.fn();
    void pause.then(done);
    await vi.advanceTimersByTimeAsync(0);

    return done;
  };

  it('waits what the person set, and nothing before the first step nor at 0', async () => {
    const { signal } = new AbortController();
    expect(await ended(pauseBefore({ current: 2000 }, 0, signal))).toHaveBeenCalled();
    expect(await ended(pauseBefore({ current: 0 }, 1, signal))).toHaveBeenCalled();

    const done = await ended(pauseBefore({ current: 2000 }, 1, signal));
    await vi.advanceTimersByTimeAsync(1900);
    expect(done).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(100);
    expect(done).toHaveBeenCalled();
  });

  it('ends as the play is stopped, however long it is', async () => {
    const controller = new AbortController();
    const done = await ended(pauseBefore({ current: 60_000 }, 1, controller.signal));
    expect(done).not.toHaveBeenCalled();

    controller.abort();
    await vi.advanceTimersByTimeAsync(0);
    expect(done).toHaveBeenCalled();
    expect(await ended(pauseBefore({ current: 60_000 }, 1, controller.signal))).toHaveBeenCalled();
  });
});
