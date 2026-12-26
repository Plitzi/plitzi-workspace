import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import usePlays from './usePlays';

import type { PlayHooks } from './flowPlay';
import type { StudioMode } from './TestStudioContext';
import type { CanvasResult } from './usePlays';
import type { E2eTest } from '@plitzi/sdk-shared';
import type { SetStateAction } from 'react';

const testOf = (id: string, more: Partial<E2eTest> = {}): E2eTest => ({
  id,
  title: id,
  page: '/',
  steps: [{ kind: 'click', element: 'a' }],
  ...more
});

/** The plays with a canvas where each test goes on until it is let end, or stopped. */
const studio = () => {
  const ends = new Map<string, () => void>();
  let mode: StudioMode = 'idle';
  const setMode = (next: SetStateAction<StudioMode>) => {
    mode = typeof next === 'function' ? next(mode) : next;
  };
  const playOnCanvas = vi.fn(
    (test: E2eTest, { signal }: PlayHooks) =>
      new Promise<CanvasResult>(resolve => {
        const result = { id: test.id, title: test.title, ms: 1, steps: [{ said: 'Press a', ok: true, ms: 1 }] };
        ends.set(test.id, () => resolve({ ...result, ok: true, pages: ['home'] }));
        signal.addEventListener('abort', () => resolve({ ...result, ok: false, stopped: true }));
      })
  );
  const { result } = renderHook(() =>
    usePlays({
      canvas: { current: null },
      playOnCanvas,
      flow: { current: undefined },
      tests: { current: { e2e: [testOf('one'), testOf('two'), testOf('three'), testOf('clock', { clock: 'now' })] } },
      delay: { current: 0 },
      space: () => pages => `space of ${pages?.join(', ') ?? 'every page'}`,
      setMode,
      picture: vi.fn()
    })
  );

  return {
    result,
    playOnCanvas,
    end: (id: string) => act(() => ends.get(id)?.()),
    mode: () => mode
  };
};

describe('tests played from their rows', () => {
  it('plays one, the next pressed waiting its turn', async () => {
    const { result, end, mode } = studio();
    act(() => result.current.playListed('one'));
    act(() => result.current.playListed('two'));
    // Pressed again, it is played once.
    act(() => result.current.playListed('two'));
    expect(result.current.suite).toBe('list');
    expect(mode()).toBe('playing');
    expect([result.current.states.one?.state, result.current.states.two?.state]).toEqual(['playing', 'queued']);

    end('one');
    await waitFor(() => expect(result.current.states.two?.state).toBe('playing'));
    expect(result.current.states.one?.state).toBe('passed');

    end('two');
    await waitFor(() => expect(result.current.suite).toBeUndefined());
    expect(result.current.states.two?.state).toBe('passed');
    expect(mode()).toBe('idle');
  });

  it('is of the pages it went through, or of the whole space where the server says none', async () => {
    const { result, end } = studio();
    act(() => result.current.playListed('one'));
    end('one');
    await waitFor(() => expect(result.current.states.one).toMatchObject({ space: 'space of home', pages: ['home'] }));

    act(() => result.current.report([{ id: 'one', title: 'one', ok: true, ms: 1, steps: [] }]));
    expect(result.current.states.one).toMatchObject({ on: 'server', space: 'space of every page' });
    expect(result.current.states.one).not.toHaveProperty('pages');
  });

  it('stops the one playing and goes on with the rest, or takes out one waiting', async () => {
    const { result, playOnCanvas } = studio();
    act(() => ['one', 'two', 'three'].forEach(result.current.playListed));
    act(() => result.current.stopListed('two'));
    act(() => result.current.stopListed('one'));
    await waitFor(() => expect(result.current.states.three?.state).toBe('playing'));
    expect([result.current.states.one?.state, result.current.states.two?.state]).toEqual(['stopped', 'stopped']);
    expect(playOnCanvas).toHaveBeenCalledTimes(2);
  });

  it('stops them all at once', async () => {
    const { result, playOnCanvas } = studio();
    act(() => result.current.playAll());
    expect(result.current.suite).toBe('page');
    act(() => result.current.stop());
    await waitFor(() => expect(result.current.suite).toBeUndefined());
    expect(playOnCanvas).toHaveBeenCalledTimes(1);
    expect(result.current.states.three?.state).toBe('stopped');
  });

  it('says of one only the server plays that it does, and plays nothing', () => {
    const { result, playOnCanvas } = studio();
    act(() => result.current.playListed('clock'));
    expect(result.current.states.clock?.state).toBe('server');
    expect(result.current.suite).toBeUndefined();
    expect(playOnCanvas).not.toHaveBeenCalled();
  });
});
