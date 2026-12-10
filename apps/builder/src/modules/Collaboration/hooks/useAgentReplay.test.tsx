import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RTEvent } from '@plitzi/sdk-shared/websockets';
import BuilderSubscriptionsContext from '@pmodules/Network/contexts/BuilderSubscriptionsContext';

import useAgentReplay from './useAgentReplay';

import type { BuilderSubscriptionsContextValue } from '@pmodules/Network/contexts/BuilderSubscriptionsContext';
import type { Element, Schema } from '@plitzi/sdk-shared';
import type { ReactNode } from 'react';

const store = vi.hoisted(() => ({ state: {} as Record<string, unknown> }));
vi.mock('@plitzi/sdk-shared/store', () => ({
  useBuilderStoreGetter: (key: string) => () => store.state[key]
}));

const el = (id: string, items: string[] = [], attributes: Record<string, unknown> = {}): Element => ({
  id,
  attributes,
  definition: { type: 'container', label: id, rootId: 'home', items, styleSelectors: { base: '' } }
});

const schemaOf = (elements: Element[]): Schema =>
  ({ flat: Object.fromEntries(elements.map(each => [each.id, each])), pages: ['home'] }) as unknown as Schema;

const before = schemaOf([el('home', ['hero']), el('hero')]);
const after = schemaOf([el('home', ['hero', 'card']), el('hero'), el('card', ['title']), el('title')]);

const deliver = vi.fn();
const apply = vi.fn((schema: Schema) => {
  store.state.schema = schema;
});

const wrapper = ({ children }: { children: ReactNode }) => (
  <BuilderSubscriptionsContext value={{ subscriptionsDeliver: deliver } as unknown as BuilderSubscriptionsContextValue}>
    {children}
  </BuilderSubscriptionsContext>
);

const delivered = () =>
  deliver.mock.calls.map(([message]) => {
    const { type, payload } = message as { type: RTEvent; payload: { action: string; anchorId?: string; id?: string } };

    return `${type === RTEvent.MOUSE ? 'mouse' : 'element'}:${payload.action}:${payload.anchorId ?? payload.id ?? ''}`;
  });

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
  store.state = { schema: before, 'navigation.currentPageId': 'home' };
  deliver.mockClear();
  apply.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useAgentReplay', () => {
  it('plays the change element by element, the agent’s cursor on each, and ends in what it saved', async () => {
    const { result } = renderHook(() => useAgentReplay(apply), { wrapper });

    act(() => result.current('agent-4-claude', after));
    expect(Object.keys(apply.mock.calls[0][0].flat)).toEqual(['home', 'hero', 'card']);

    await act(() => vi.runAllTimersAsync());

    expect(apply).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(apply.mock.calls[1][0])).toBe(JSON.stringify(after));
    expect(delivered()).toEqual([
      'mouse:mouseEnter:',
      'mouse:mouseMove:card',
      'element:selected:card',
      'mouse:mouseMove:title',
      'element:selected:title',
      'mouse:mouseLeave:'
    ]);
  });

  it('applies the change at once, with no cursor, for a person who chose so', () => {
    window.localStorage.setItem('builder-state', JSON.stringify({ agent: { watchBuild: false } }));
    const { result } = renderHook(() => useAgentReplay(apply), { wrapper });

    act(() => result.current('agent-4-claude', after));

    expect(apply).toHaveBeenCalledTimes(1);
    expect(apply).toHaveBeenCalledWith(after);
    expect(deliver).not.toHaveBeenCalled();
  });

  // The person edited the hero while the card was arriving: the card is finished onto their edit, not over it.
  it('ends the play on someone else’s edit, what had yet to arrive put on the document as it then is', async () => {
    const { result } = renderHook(() => useAgentReplay(apply), { wrapper });
    act(() => result.current('agent-4-claude', after));
    const shown = store.state.schema as Schema;
    store.state.schema = { ...shown, flat: { ...shown.flat, hero: el('hero', [], { content: 'Mine' }) } };

    await act(() => vi.runAllTimersAsync());

    const done = apply.mock.calls[apply.mock.calls.length - 1][0];
    expect(done.flat.hero.attributes).toEqual({ content: 'Mine' });
    expect(done.flat.title).toBeDefined();
    expect(done.flat.card.definition.items).toEqual(['title']);
  });

  it('finishes a change still playing when the next one arrives, and plays that one from there', async () => {
    const next = schemaOf([...Object.values(after.flat), el('footer')]);
    next.flat.home = el('home', ['hero', 'card', 'footer']);
    const { result } = renderHook(() => useAgentReplay(apply), { wrapper });

    act(() => result.current('agent-4-claude', after));
    act(() => result.current('agent-4-claude', next));
    await act(() => vi.runAllTimersAsync());

    expect(JSON.stringify(apply.mock.calls[1][0])).toBe(JSON.stringify(after));
    expect(JSON.stringify(apply.mock.calls[apply.mock.calls.length - 1][0])).toBe(JSON.stringify(next));
  });
});
