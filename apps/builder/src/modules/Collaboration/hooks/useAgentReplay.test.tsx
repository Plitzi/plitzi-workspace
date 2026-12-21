import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RTEvent } from '@plitzi/sdk-shared/websockets';
import BuilderSubscriptionsContext from '@pmodules/Network/contexts/BuilderSubscriptionsContext';

import useAgentReplay from './useAgentReplay';

import type { Element, Schema } from '@plitzi/sdk-shared';
import type { BuilderSubscriptionsContextValue } from '@pmodules/Network/contexts/BuilderSubscriptionsContext';
import type { ReactNode } from 'react';

const store = vi.hoisted((): { state: Record<string, unknown> } => ({ state: {} }));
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

type Delivered = { type: RTEvent; payload: { action: string; rootId: string; anchorId?: string; id?: string } };

const deliver = vi.fn<(message: Delivered) => void>();
const apply = vi.fn((schema: Schema) => {
  store.state.schema = schema;
});

const wrapper = ({ children }: { children: ReactNode }) => (
  <BuilderSubscriptionsContext value={{ subscriptionsDeliver: deliver } as unknown as BuilderSubscriptionsContextValue}>
    {children}
  </BuilderSubscriptionsContext>
);

const delivered = () =>
  deliver.mock.calls.map(([{ type, payload }]) => {
    return `${type === RTEvent.MOUSE ? 'mouse' : 'element'}:${payload.action}:${payload.anchorId ?? payload.id ?? ''}`;
  });

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
  // Followed: the agent whose change is played. Anyone else's lands at once.
  store.state = { schema: before, 'navigation.currentPageId': 'home', 'collaboration.following': 'agent-4-claude' };
  deliver.mockClear();
  apply.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useAgentReplay', () => {
  it('plays the change element by element, the agent’s cursor on each, and ends in what it saved', async () => {
    const { result } = renderHook(() => useAgentReplay(apply), { wrapper });

    act(() => result.current.play('agent-4-claude', after));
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

    act(() => result.current.play('agent-4-claude', after));

    expect(apply).toHaveBeenCalledTimes(1);
    expect(apply).toHaveBeenCalledWith(after);
    expect(deliver).not.toHaveBeenCalled();
  });

  // Two agents at work, one followed: the other's writes slowed the canvas, played as the followed one's were.
  it('applies at once, with no cursor, the change of an agent the person does not follow', () => {
    const { result } = renderHook(() => useAgentReplay(apply), { wrapper });

    act(() => result.current.play('agent-9-codex', after));

    expect(apply).toHaveBeenCalledTimes(1);
    expect(apply).toHaveBeenCalledWith(after);
    expect(deliver).not.toHaveBeenCalled();
  });

  // Another agent wrote while the followed one's change was arriving: its write holds the whole document, newer.
  it('ends the play on another’s write, landing the newer document whole — never an older one after it', async () => {
    const { result } = renderHook(() => useAgentReplay(apply), { wrapper });
    act(() => result.current.play('agent-4-claude', after));
    const newer = schemaOf([...Object.values(after.flat), el('footer')]);
    newer.flat.home = el('home', ['hero', 'card', 'footer']);
    apply.mockClear();

    act(() => result.current.play('agent-9-codex', newer));
    await act(() => vi.runAllTimersAsync());

    expect(apply.mock.calls.map(([schema]) => schema)).toEqual([newer]);
    expect(store.state.schema).toBe(newer);
  });

  // The followed agent wrote again before its first change had all arrived: the rest is shown with the next one.
  it('goes on from what the canvas shows when the followed agent writes again, ending in its latest', async () => {
    const { result } = renderHook(() => useAgentReplay(apply), { wrapper });
    act(() => result.current.play('agent-4-claude', after));
    const newer = schemaOf([...Object.values(after.flat), el('footer')]);
    newer.flat.home = el('home', ['hero', 'card', 'footer']);

    act(() => result.current.play('agent-4-claude', newer));
    await act(() => vi.runAllTimersAsync());

    const shown = apply.mock.calls.map(([schema]) => Object.keys(schema.flat).length);
    expect(shown).toEqual([...shown].sort((a, b) => a - b));
    expect(JSON.stringify(store.state.schema)).toBe(JSON.stringify(newer));
    expect(delivered()).toContain('mouse:mouseMove:footer');
  });

  // A person's edit arrived mid-play and waited for the play's next moment to finish it: now it ends it at once.
  it('ends the play at once when settled, what it had yet to show landing whole before the change on top', async () => {
    const { result } = renderHook(() => useAgentReplay(apply), { wrapper });
    act(() => result.current.play('agent-4-claude', after));
    apply.mockClear();
    deliver.mockClear();

    act(() => result.current.settle());

    expect(apply.mock.calls.map(([schema]) => schema)).toEqual([after]);
    await act(() => vi.runAllTimersAsync());
    // Nothing more of it drawn: no step, no cursor on what it had yet to show.
    expect(apply).toHaveBeenCalledTimes(1);
    expect(delivered().filter(each => each.includes('title'))).toEqual([]);
  });

  it('settles to nothing when nothing plays', () => {
    const { result } = renderHook(() => useAgentReplay(apply), { wrapper });

    act(() => result.current.settle());

    expect(apply).not.toHaveBeenCalled();
  });

  // Someone else changed an element the play had yet to show: theirs is kept, never the agent's written over it.
  it('keeps someone else’s edit of what had yet to arrive as the play ends', async () => {
    const { result } = renderHook(() => useAgentReplay(apply), { wrapper });
    act(() => result.current.play('agent-4-claude', after));
    const shown = store.state.schema as Schema;
    store.state.schema = { ...shown, flat: { ...shown.flat, title: el('title', [], { content: 'Theirs' }) } };

    await act(() => vi.runAllTimersAsync());

    const done = apply.mock.calls[apply.mock.calls.length - 1][0];
    expect(done.flat.title.attributes).toEqual({ content: 'Theirs' });
    expect(done.flat.card.definition.items).toEqual(['title']);
  });

  // The person edited the hero while the card was arriving: the card is finished onto their edit, not over it.
  it('ends the play on someone else’s edit, what had yet to arrive put on the document as it then is', async () => {
    const { result } = renderHook(() => useAgentReplay(apply), { wrapper });
    act(() => result.current.play('agent-4-claude', after));
    const shown = store.state.schema as Schema;
    store.state.schema = { ...shown, flat: { ...shown.flat, hero: el('hero', [], { content: 'Mine' }) } };

    await act(() => vi.runAllTimersAsync());

    const done = apply.mock.calls[apply.mock.calls.length - 1][0];
    expect(done.flat.hero.attributes).toEqual({ content: 'Mine' });
    expect(done.flat.title).toBeDefined();
    expect(done.flat.card.definition.items).toEqual(['title']);
  });

  describe('followed', () => {
    // The agent worked on the about page alone, while the person has home open.
    const elsewhere = schemaOf([...Object.values(before.flat), el('about', ['line']), el('line')]);
    elsewhere.pages = ['home', 'about'];
    elsewhere.flat.about = {
      ...el('about', ['line']),
      definition: { ...el('about', ['line']).definition, rootId: 'about' }
    };
    elsewhere.flat.line = { ...el('line'), definition: { ...el('line').definition, rootId: 'about' } };

    const entered = () =>
      deliver.mock.calls.flatMap(([{ payload }]) => (payload.action === 'mouseEnter' ? [payload.rootId] : []));

    beforeEach(() => {
      store.state.schema = { ...before, pages: ['home', 'about'] };
      // The follow goes after the agent's cursor.
      deliver.mockImplementation(({ payload }) => {
        if (payload.action === 'mouseEnter') {
          store.state['navigation.currentPageId'] = payload.rootId;
        }
      });
    });

    afterEach(() => {
      deliver.mockReset();
    });

    it('goes to the page the followed agent changed, and plays its change there', async () => {
      store.state['collaboration.following'] = 'agent-4-claude';
      const { result } = renderHook(() => useAgentReplay(apply), { wrapper });

      act(() => result.current.play('agent-4-claude', elsewhere));
      await act(() => vi.runAllTimersAsync());

      expect(entered()[0]).toBe('about');
      expect(delivered()).toContain('mouse:mouseMove:line');
      expect(JSON.stringify(apply.mock.calls[apply.mock.calls.length - 1][0])).toBe(JSON.stringify(elsewhere));
    });

    it('stays on the page open when the person keeps it so, the change applied at once', () => {
      store.state['collaboration.following'] = 'agent-4-claude';
      window.localStorage.setItem('builder-state', JSON.stringify({ collaboration: { followAcrossPages: false } }));
      const { result } = renderHook(() => useAgentReplay(apply), { wrapper });

      act(() => result.current.play('agent-4-claude', elsewhere));

      expect(entered()).toEqual([]);
      expect(apply).toHaveBeenCalledWith(elsewhere);
    });

    it('never leaves the page open for an agent nobody follows', () => {
      store.state['collaboration.following'] = undefined;
      const { result } = renderHook(() => useAgentReplay(apply), { wrapper });

      act(() => result.current.play('agent-4-claude', elsewhere));

      expect(entered()).toEqual([]);
      expect(apply).toHaveBeenCalledWith(elsewhere);
    });
  });
});
