import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import useSketchDocument from './useSketchDocument';

import type { SketchFetch } from '../helpers/api';
import type { Sketch, SketchAuthor, SketchOperation } from '@plitzi/sdk-shared/sketch';

const { fetcher, space, subscriptionManager } = vi.hoisted(() => ({
  fetcher: vi.fn(),
  space: { components: {}, classes: new Set<string>() },
  subscriptionManager: { subscribe: () => () => undefined }
}));

vi.mock('./useSketchFetch', () => ({ default: () => fetcher }));
vi.mock('./useSketchSpace', () => ({ default: () => space }));
vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: () => ({ subscriptionManager }) }));

const ME: SketchAuthor = { userId: 1, name: 'ana' };
const sketchOf = (title: string): Sketch => ({
  id: 's1',
  title,
  pageIds: [],
  notes: [],
  references: [],
  flows: [],
  createdBy: ME,
  createdAt: 1,
  updatedBy: ME,
  updatedAt: 1
});
const kept = (title: string) => Response.json({ sketch: sketchOf(title), pages: [], problems: {}, unreadable: [] });
const rename = (title: string): SketchOperation[] => [{ op: 'updateSketch', title }];

/** The server of one sketch: what each request is answered, in order; a read past them answers the sketch. */
const answering = (...answers: (() => Promise<Response>)[]) =>
  vi.mocked<SketchFetch>(fetcher).mockImplementation(() => answers.shift()?.() ?? Promise.resolve(kept('Kept')));
const cut = () => Promise.reject(new TypeError('Failed to fetch'));

const writes = () =>
  fetcher.mock.calls.filter(([, init]) => (init as { method?: string } | undefined)?.method === 'POST');

beforeEach(() => {
  vi.clearAllMocks();
});

describe('a sketch the network leaves for a moment', () => {
  // A write that reached nobody, and the read after it neither: every write queued behind them was skipped until the
  // builder was loaded again, the sketch looking kept all along.
  it('goes on writing after a write and its read were both cut', async () => {
    answering(() => Promise.resolve(kept('Ideas')), cut, cut);
    const { result } = renderHook(() => useSketchDocument('s1', ME));
    await waitFor(() => expect(result.current.status).toBe('ready'));

    act(() => void result.current.change(rename('First')));
    await waitFor(() => expect(result.current.refusal).toMatch(/could not be reached/));

    act(() => void result.current.change(rename('Second')));
    await waitFor(() => expect(writes()).toHaveLength(2));
    await waitFor(() => expect(result.current.sketch?.title).toBe('Kept'));
    expect(result.current.status).toBe('ready');
  });

  it('is read again as the browser is back on the network, with nobody reloading', async () => {
    answering(cut);
    const { result } = renderHook(() => useSketchDocument('s1', ME));
    await waitFor(() => expect(result.current.status).toBe('failed'));

    act(() => void window.dispatchEvent(new Event('online')));
    await waitFor(() => expect(result.current.status).toBe('ready'));
  });
});
