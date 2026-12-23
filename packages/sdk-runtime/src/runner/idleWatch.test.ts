import { describe, expect, it, vi } from 'vitest';

import { createIdleWatch, STILL_LOOKS } from './idleWatch';

const watched = (probe: () => Promise<unknown> = () => Promise.resolve()) => {
  const clock = { waitBegins: vi.fn(), waitEnds: vi.fn() };
  const idle = createIdleWatch({ clock, probe });

  return {
    clock,
    idle,
    stand: async (cpuMs = 1) => {
      for (let look = 0; look <= STILL_LOOKS + 1; look++) {
        idle.look(cpuMs);
      }
      await new Promise(resolve => setImmediate(resolve));
    }
  };
};

describe('createIdleWatch', () => {
  it('counts as its own the time of code that stands still and answers when asked', async () => {
    const { clock, stand } = watched();
    await stand();

    expect(clock.waitBegins).toHaveBeenCalledOnce();
  });

  it('leaves to the runner the time of code that never got its turn to answer', async () => {
    const { clock, stand } = watched(() => new Promise(() => undefined));
    await stand();

    expect(clock.waitBegins).not.toHaveBeenCalled();
  });

  it('never asks while the platform owes it an answer', async () => {
    const probe = vi.fn(() => Promise.resolve());
    const { idle, stand } = watched(probe);
    idle.asks();
    await stand();

    expect(probe).not.toHaveBeenCalled();
  });

  it('ends the wait once the code moves', async () => {
    const { clock, idle, stand } = watched();
    await stand();
    idle.look(1);
    idle.look(1);

    expect(clock.waitEnds).not.toHaveBeenCalled();
    idle.look(5);
    expect(clock.waitEnds).toHaveBeenCalledOnce();
  });
});
