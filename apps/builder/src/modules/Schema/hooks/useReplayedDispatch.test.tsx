import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SchemaActions } from '@plitzi/sdk-schema';
import BuilderSubscriptionsContext from '@pmodules/Network/contexts/BuilderSubscriptionsContext';

import useReplayedDispatch from './useReplayedDispatch';

import type { SchemaReducerActions } from '@plitzi/sdk-schema';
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

/** What the reducer was handed, in order — and the store as it would be after each. */
const dispatched: SchemaReducerActions[] = [];
const dispatchToReducer = (action: SchemaReducerActions) => {
  dispatched.push(action);
  const schema = store.state.schema as Schema;
  if (action.type === SchemaActions.SCHEMA_UPDATE) {
    store.state.schema = action.schema;
  } else if (action.type === SchemaActions.SCHEMA_UPDATE_ELEMENT) {
    store.state.schema = { ...schema, flat: { ...schema.flat, [action.element.id]: action.element } };
  }
};

const wrapper = ({ children }: { children: ReactNode }) => (
  <BuilderSubscriptionsContext value={{ subscriptionsDeliver: vi.fn() } as unknown as BuilderSubscriptionsContextValue}>
    {children}
  </BuilderSubscriptionsContext>
);

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
  dispatched.length = 0;
  store.state = { schema: before, 'navigation.currentPageId': 'home', 'collaboration.following': 'agent-4-claude' };
});

afterEach(() => {
  vi.useRealTimers();
});

// A person's edit arrived while the followed agent's card was still being drawn: it waited for the play's next
// moment. Now every change ends the play at once — the rest lands whole, the change on top — one pattern for all.
describe('useReplayedDispatch', () => {
  it('ends the play at once on another change: the agent’s document whole first, the change on top', async () => {
    const { result } = renderHook(() => useReplayedDispatch(dispatchToReducer), { wrapper });
    act(() => result.current.playAgentChange('agent-4-claude', after));
    const edit = el('hero', [], { content: 'Mine' });

    act(() =>
      result.current.dispatchSchema({
        type: SchemaActions.SCHEMA_UPDATE_ELEMENT,
        element: edit,
        fromSubscriptions: true
      })
    );
    await act(() => vi.runAllTimersAsync());

    expect(dispatched.map(action => action.type)).toEqual([
      SchemaActions.SCHEMA_UPDATE,
      SchemaActions.SCHEMA_UPDATE,
      SchemaActions.SCHEMA_UPDATE_ELEMENT
    ]);
    expect(dispatched[1]).toMatchObject({ schema: after });
    const done = store.state.schema as Schema;
    expect(done.flat.hero).toBe(edit);
    expect(done.flat.title).toBeDefined();
  });

  it('puts a change straight on when nothing plays', () => {
    const { result } = renderHook(() => useReplayedDispatch(dispatchToReducer), { wrapper });
    const edit = el('hero', [], { content: 'Mine' });

    act(() => result.current.dispatchSchema({ type: SchemaActions.SCHEMA_UPDATE_ELEMENT, element: edit }));

    expect(dispatched.map(action => action.type)).toEqual([SchemaActions.SCHEMA_UPDATE_ELEMENT]);
  });
});
