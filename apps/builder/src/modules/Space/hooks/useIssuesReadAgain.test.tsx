import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import QueueStatusContext from '@pmodules/Queue/QueueStatusContext';

import useIssuesReadAgain, { QUIET_MS } from './useIssuesReadAgain';

import type { ReactNode } from 'react';

const mutate = vi.hoisted(() => vi.fn(() => Promise.resolve(undefined)));
/** What the space's activity calls when something joins it. */
const activity = vi.hoisted((): { added?: (places: string[]) => void } => ({}));
vi.mock('./useSpaceIssues', () => ({ default: () => ({ refresh: mutate }) }));
vi.mock('@pmodules/Network/hooks/useActivityAdded', () => ({
  default: (_kinds: unknown, onAdded: (places: string[]) => void) => {
    activity.added = onAdded;
  }
}));

/** The hook as the builder mounts it, under a save queue whose state the test moves with `queue.busy`. */
const queue = { busy: false };

const mount = (busy: boolean) => {
  queue.busy = busy;

  return renderHook(() => useIssuesReadAgain(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueueStatusContext value={queue.busy}>{children}</QueueStatusContext>
    )
  });
};

const settle = (busy: boolean, rerender: () => void) => {
  queue.busy = busy;
  rerender();
};

beforeEach(() => {
  mutate.mockClear();
});

describe('useIssuesReadAgain', () => {
  // The server reads what it holds, so asking while a save is queued answers for a space the builder has moved past.
  it('asks again once the save queue drains and stays so a moment, and not before', () => {
    vi.useFakeTimers();
    const { rerender } = mount(true);
    expect(mutate).not.toHaveBeenCalled();

    settle(true, rerender);
    settle(false, rerender);
    expect(mutate).not.toHaveBeenCalled();

    vi.advanceTimersByTime(QUIET_MS);
    expect(mutate).toHaveBeenCalledTimes(1);

    settle(false, rerender);
    vi.advanceTimersByTime(QUIET_MS);
    expect(mutate).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  // Each save of an edit drains the queue: the list was asked for after every one, the whole space read each time.
  it('asks once for a run of saves, after the last', () => {
    vi.useFakeTimers();
    const { rerender } = mount(true);
    for (let save = 0; save < 5; save++) {
      settle(false, rerender);
      vi.advanceTimersByTime(QUIET_MS / 3);
      settle(true, rerender);
    }

    settle(false, rerender);
    vi.advanceTimersByTime(QUIET_MS);
    expect(mutate).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  // A data file written to answer a notice left the notice up until the next edit of a page.
  it('asks again when something is written outside the queue on the draft, and not on a branch', () => {
    vi.useFakeTimers();
    mount(false);

    activity.added?.(['main/menu']);
    vi.advanceTimersByTime(QUIET_MS);
    expect(mutate).not.toHaveBeenCalled();

    activity.added?.(['main']);
    vi.advanceTimersByTime(QUIET_MS);
    expect(mutate).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});
