import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import useActivityAdded, { ACTIVITY_GATHER_MS } from './useActivityAdded';

type Listener = (payload: { kind: string; environment: string }) => void;

const listeners = new Set<Listener>();
const off = vi.fn();

vi.mock('./useBuilderNetwork', () => ({
  default: () => ({
    subscriptionManager: {
      subscribe: (_event: string, listener: Listener) => {
        listeners.add(listener);

        return () => {
          listeners.delete(listener);
          off();
        };
      }
    }
  })
}));

const tell = (kind: string, environment = 'main') => {
  for (const listener of listeners) {
    listener({ kind, environment });
  }
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  listeners.clear();
  off.mockClear();
});

describe('useActivityAdded', () => {
  it('answers a burst of what it watches once, with where each happened', () => {
    const onAdded = vi.fn();
    renderHook(() => useActivityAdded(['change', 'branch'], onAdded));

    tell('change');
    tell('change', 'branch:menu');
    tell('comment');
    tell('branch', 'branch:menu');
    expect(onAdded).not.toHaveBeenCalled();

    vi.advanceTimersByTime(ACTIVITY_GATHER_MS);
    expect(onAdded).toHaveBeenCalledTimes(1);
    expect(onAdded).toHaveBeenCalledWith(['main', 'branch:menu']);
  });

  it('answers nothing of a kind it does not watch, and stops listening as it goes', () => {
    const onAdded = vi.fn();
    const { unmount } = renderHook(() => useActivityAdded(['branch'], onAdded));

    tell('publish');
    vi.advanceTimersByTime(ACTIVITY_GATHER_MS);
    expect(onAdded).not.toHaveBeenCalled();

    tell('branch');
    unmount();
    vi.advanceTimersByTime(ACTIVITY_GATHER_MS);
    expect(onAdded).not.toHaveBeenCalled();
    expect(off).toHaveBeenCalledTimes(1);
  });
});
