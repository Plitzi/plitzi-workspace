import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { settle } from './page';

import type { E2ePage } from './page';

type Box = { left: number; top: number; right: number; bottom: number; width: number };

/** A page of a title and an ornament: each box where it is as it is read, and the animations running on it. */
const pageOf = (animations: (ornament: object, timeline: object) => object[], moves: 'title' | 'ornament') => {
  const nodeOf = (name: string) => {
    let left = 0;
    const node = {
      contains: (other: unknown) => other === node,
      getBoundingClientRect: (): Box => {
        left += moves === name ? 5 : 0;

        return { left, top: 0, right: left + 10, bottom: 10, width: 10 };
      }
    };

    return node;
  };
  const title = nodeOf('title');
  const ornament = nodeOf('ornament');
  const timeline = {};
  const view = {
    innerHeight: 100,
    innerWidth: 10_000,
    document: {
      timeline,
      getAnimations: () => animations(ornament, timeline),
      body: { querySelectorAll: () => [title, ornament] }
    }
  };

  return { evaluate: (run: (options: unknown, view: unknown) => unknown, options: unknown) => run(options, view) };
};

const settledIn = async (page: unknown): Promise<number> => {
  const start = Date.now();
  let took = -1;
  void settle(page as E2ePage).then(() => {
    took = Date.now() - start;
  });
  await vi.advanceTimersByTimeAsync(5000);

  return took;
};

const endless = (target: object, timeline: object, pseudoElement: string | null = null) => ({
  timeline,
  finished: new Promise(() => undefined),
  effect: { target, pseudoElement, getTiming: () => ({ iterations: Infinity }) }
});

describe('a page settled after a step', () => {
  beforeEach(() => void vi.useFakeTimers());

  afterEach(() => void vi.useRealTimers());

  it('does not wait for an ornament adrift for ever', async () => {
    expect(await settledIn(pageOf((ornament, timeline) => [endless(ornament, timeline)], 'ornament'))).toBeLessThan(
      1000
    );
  });

  it('waits, up to its bound, for what else moves', async () => {
    expect(await settledIn(pageOf((ornament, timeline) => [endless(ornament, timeline)], 'title'))).toBe(3000);
    expect(await settledIn(pageOf(() => [], 'ornament'))).toBe(3000);
    // What moves is its `::before`, not it.
    expect(await settledIn(pageOf((ornament, timeline) => [endless(ornament, timeline, '::before')], 'ornament'))).toBe(
      3000
    );
  });
});
