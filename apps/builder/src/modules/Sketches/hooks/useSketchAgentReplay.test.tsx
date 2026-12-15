import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import BuilderSubscriptionsContext from '@pmodules/Network/contexts/BuilderSubscriptionsContext';

import useSketchAgentReplay from './useSketchAgentReplay';

import type { SketchNode, SketchPage } from '@plitzi/sdk-shared/sketch';
import type { BuilderSubscriptionsContextValue } from '@pmodules/Network/contexts/BuilderSubscriptionsContext';
import type { ReactNode } from 'react';

const author = { userId: 1, name: 'ana' };

const node = (id: string, parentId: string, z: number): SketchNode => ({
  id,
  parentId,
  type: 'object',
  kind: 'button',
  box: { x: 10 * z, y: 0, width: 100, height: 40, rotation: 0 },
  z,
  version: 1,
  look: {}
});

const page = (nodes: SketchNode[]): SketchPage => ({
  id: 'home',
  sketchId: 's1',
  title: 'Home',
  x: 0,
  y: 0,
  width: 1000,
  height: 800,
  breakpoint: 'desktop',
  source: { kind: 'empty' },
  tries: {},
  nodes: Object.fromEntries(nodes.map(each => [each.id, each])),
  createdBy: author,
  createdAt: 1,
  updatedBy: author,
  updatedAt: 1
});

const before = page([node('kept', 'home', 1)]);
const after = page([node('kept', 'home', 1), node('one', 'home', 2), node('two', 'home', 3)]);

const deliver = vi.fn();

const wrapper = ({ children }: { children: ReactNode }) => (
  <BuilderSubscriptionsContext value={{ subscriptionsDeliver: deliver } as unknown as BuilderSubscriptionsContextValue}>
    {children}
  </BuilderSubscriptionsContext>
);

const said = () =>
  deliver.mock.calls.map(([message]) => {
    const { payload } = message as { payload: { action: string; nodeIds?: string[]; instanceId: string } };

    return `${payload.instanceId}:${payload.action}${payload.nodeIds ? `:${payload.nodeIds.join(',')}` : ''}`;
  });

const render = (pages: Record<string, SketchPage>) =>
  renderHook(
    ({ kept }: { kept: Record<string, SketchPage> }) =>
      useSketchAgentReplay({ sketchId: 's1', pages: kept, pageOrder: ['home'], zoom: 1 }),
    { wrapper, initialProps: { kept: pages } }
  );

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
  deliver.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useSketchAgentReplay', () => {
  it('plays the write one thing at a time, the agent’s cursor and selection on each, then lets it go', () => {
    const { result, rerender } = render({ home: before });

    act(() => result.current.play({ by: 'agent-1-claude', changes: [{ before, after }] }));
    rerender({ kept: { home: after } });

    expect(Object.keys(result.current.shown?.home.nodes ?? {})).toEqual(['kept', 'one']);
    expect(said()).toEqual(['agent-1-claude:pointer', 'agent-1-claude:view:one']);

    act(() => {
      vi.advanceTimersByTime(2000);
    });

    expect(result.current.shown).toBeUndefined();
    expect(said()).toContain('agent-1-claude:view:two');

    act(() => {
      vi.advanceTimersByTime(2000);
    });

    expect(said().at(-1)).toBe('agent-1-claude:leave');
  });

  it('shows everything at once when the page is edited meanwhile', () => {
    const { result, rerender } = render({ home: before });

    act(() => result.current.play({ by: 'agent-1-claude', changes: [{ before, after }] }));
    rerender({ kept: { home: { ...after, title: 'Edited' } } });
    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(result.current.shown).toBeUndefined();
  });

  it('gives each thing the pace the person chose, however small the write', () => {
    window.localStorage.setItem('builder-state', JSON.stringify({ agent: { replayPace: 500 } }));
    const { result, rerender } = render({ home: before });

    act(() => result.current.play({ by: 'agent-1-claude', changes: [{ before, after }] }));
    rerender({ kept: { home: after } });
    act(() => {
      vi.advanceTimersByTime(490);
    });

    expect(result.current.shown).toBeDefined();

    act(() => {
      vi.advanceTimersByTime(10);
    });

    expect(result.current.shown).toBeUndefined();
  });

  it('applies the write at once when the person chose not to watch', () => {
    window.localStorage.setItem('builder-state', JSON.stringify({ agent: { watchBuild: false } }));
    const { result } = render({ home: before });

    act(() => result.current.play({ by: 'agent-1-claude', changes: [{ before, after }] }));

    expect(result.current.shown).toBeUndefined();
    expect(deliver).not.toHaveBeenCalled();
  });
});
