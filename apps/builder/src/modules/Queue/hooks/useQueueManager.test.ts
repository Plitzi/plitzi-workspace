import { CombinedGraphQLErrors } from '@apollo/client/core';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { SchemaActions } from '@plitzi/sdk-schema';
import { StyleVariableCategory } from '@plitzi/sdk-shared';
import { EMPTY_SCHEMA } from '@plitzi/sdk-shared/schema';
import { EMPTY_STYLE_SCHEMA } from '@plitzi/sdk-shared/style';
import { StyleActions, StyleReducer } from '@plitzi/sdk-style';

import useQueueManager from './useQueueManager';

import type { UseQueueManagerProps } from './useQueueManager';
import type { Element, Schema, Style } from '@plitzi/sdk-shared';
import type { StyleReducerActions } from '@plitzi/sdk-style';

type Mutate = UseQueueManagerProps['mutate'];

const page: Element = {
  id: 'home',
  attributes: { name: 'Home' },
  definition: { label: 'Home', type: 'page', rootId: 'home', styleSelectors: { base: '' } }
};
const prevState: Schema = { ...EMPTY_SCHEMA.schema, flat: { home: page }, pages: ['home'] };

const COLORS = StyleVariableCategory.COLOR;

/** One edit as the schema middleware queues it: what it did, the state before it, and the way to put that back. */
const edit = () => {
  const dispatch = vi.fn();
  const item = {
    kind: 'schema' as const,
    action: { type: SchemaActions.SCHEMA_UPDATE_PAGE, page: { ...page, attributes: { name: 'Renamed' } } },
    prevState,
    state: prevState,
    dispatch
  };

  return { item, dispatch };
};

const refusal = () => ({
  success: false,
  error: new CombinedGraphQLErrors({
    errors: [{ message: 'This change would break the space', extensions: { code: 'SPACE_INTEGRITY' } }]
  })
});

const run = (mutate: Mutate, props: Partial<UseQueueManagerProps> = {}) =>
  renderHook(() => useQueueManager({ delay: 0, retryTimeout: 0, maxRetries: 2, mutate, ...props }));

const reverted = { type: SchemaActions.SCHEMA_UPDATE, schema: prevState, queryFailed: true };

describe('useQueueManager', () => {
  it('sends an edit, and keeps it once the server has stored it', async () => {
    const mutate = vi.fn(() => Promise.resolve({ success: true })) as unknown as Mutate;
    const { item, dispatch } = edit();
    const { result } = run(mutate);

    result.current.enqueue(item);

    await waitFor(() =>
      expect(mutate).toHaveBeenCalledWith('SpaceUpdatePage', { page: item.action.page, before: page })
    );
    await waitFor(() => expect(result.current.processing).toBe(false));
    expect(dispatch).not.toHaveBeenCalled();
  });

  // The builder already shows the change. Left in place after the server refused it, the next save would build on a
  // state the server never had.
  it('takes back an edit the server refused, without asking again', async () => {
    const mutate = vi.fn(() => Promise.resolve(refusal())) as unknown as Mutate;
    const { item, dispatch } = edit();
    const { result } = run(mutate);

    result.current.enqueue(item);

    await waitFor(() => expect(dispatch).toHaveBeenCalledWith(reverted));
    expect(mutate).toHaveBeenCalledTimes(1);
  });

  it('asks again when the server never answered, and takes the edit back if it still does not', async () => {
    const mutate = vi.fn(() =>
      Promise.resolve({ success: false, error: new Error('Network down') })
    ) as unknown as Mutate;
    const { item, dispatch } = edit();
    const { result } = run(mutate);

    result.current.enqueue(item);

    await waitFor(() => expect(dispatch).toHaveBeenCalledWith(reverted));
    expect(mutate).toHaveBeenCalledTimes(3);
  });

  it('keeps an edit that got through on a second try', async () => {
    const mutate = vi
      .fn()
      .mockResolvedValueOnce({ success: false, error: new Error('Network down') })
      .mockResolvedValueOnce({ success: true }) as unknown as Mutate;
    const { item, dispatch } = edit();
    const { result } = run(mutate);

    result.current.enqueue(item);

    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(result.current.processing).toBe(false));
    expect(dispatch).not.toHaveBeenCalled();
  });

  // The server answered, and said its database was away: what was typed meanwhile was taken off the canvas.
  it('asks for as long as the server says its stores are away, and takes nothing back', async () => {
    const away = {
      success: false,
      error: new CombinedGraphQLErrors({
        errors: [{ message: 'Not answering now', extensions: { code: 'UNAVAILABLE' } }]
      })
    };
    const mutate = vi.fn().mockResolvedValue({ success: true });
    Array.from({ length: 6 }).forEach(() => mutate.mockResolvedValueOnce(away));
    const { item, dispatch } = edit();
    const { result } = run(mutate, { maxRetries: 2 });

    result.current.enqueue(item);

    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(7));
    await waitFor(() => expect(result.current.processing).toBe(false));
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('sends nothing while disabled', async () => {
    const mutate = vi.fn() as unknown as Mutate;
    const { item } = edit();
    const { result } = run(mutate, { disabled: true });

    result.current.enqueue(item);
    await new Promise(resolve => setTimeout(resolve, 10));

    expect(mutate).not.toHaveBeenCalled();
  });

  describe('with edits made while another is being saved', () => {
    const write = (name: string, value: string, before: Style, origin: { fromSubscriptions?: boolean }) => {
      const action = { type: StyleActions.STYLE_ADD_VARIABLE, category: COLORS, name, value, ...origin };

      return { action, state: StyleReducer(before, structuredClone(action)) };
    };

    /** A server that answers when told, and what the canvas shows: the last thing dispatched on it. */
    const saving = () => {
      const answers: ((answer: { success: boolean }) => void)[] = [];
      const mutate = vi.fn(() => new Promise(resolve => answers.push(resolve)));
      const { result } = run(mutate as unknown as Mutate, { maxRetries: 0 });
      let canvas: Style = EMPTY_STYLE_SCHEMA;
      const dispatch = (action: StyleReducerActions) => {
        canvas = StyleReducer(canvas, action);
      };
      const make = (value: string, name: string, origin: { fromSubscriptions?: boolean } = {}) => {
        const { action, state } = write(name, value, canvas, origin);
        result.current.enqueue({ kind: 'style', action, prevState: canvas, state, dispatch });
        canvas = state;
      };
      const answer = async (index: number, success: boolean) => {
        await waitFor(() => expect(answers.length).toBeGreaterThan(index));
        await act(async () => {
          answers[index]({ success });
          await Promise.resolve();
        });
      };

      return { mutate, make, answer, shown: () => Object.keys(canvas.variables[COLORS] ?? {}) };
    };

    const leaving = () => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);

      return event.defaultPrevented;
    };

    // A second loop started beside a slow write, and the server stored the older of two edits last.
    it('sends the next one only once the first is answered', async () => {
      const { mutate, make, answer } = saving();

      make('#111', 'one');
      await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
      make('#222', 'two');
      await act(() => new Promise(resolve => setTimeout(resolve, 20)));
      expect(mutate).toHaveBeenCalledTimes(1);

      await answer(0, true);
      await waitFor(() => expect(mutate).toHaveBeenCalledTimes(2));
      await answer(1, true);
    });

    // Out of the queue as it is sent, the page closed over it without a word.
    it('holds the page while one is on its way', async () => {
      const { mutate, make, answer } = saving();

      make('#111', 'one');
      await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
      expect(leaving()).toBe(true);

      await answer(0, true);
      await waitFor(() => expect(leaving()).toBe(false));
    });

    it('takes back only the refused one, and later the next refused on top of what is left', async () => {
      const { make, answer, shown } = saving();

      make('#111', 'one');
      await waitFor(() => expect(leaving()).toBe(true));
      make('#222', 'two');
      make('#333', 'theirs', { fromSubscriptions: true });
      make('#444', 'four');

      await answer(0, false);
      await waitFor(() => expect(shown()).toEqual(['two', 'theirs', 'four']));

      await answer(1, false);
      await waitFor(() => expect(shown()).toEqual(['theirs', 'four']));
      await answer(2, true);
    });

    it('never sends what somebody else changed', async () => {
      const { mutate, make, answer } = saving();

      make('#333', 'theirs', { fromSubscriptions: true });
      make('#111', 'one');
      await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
      make('#444', 'theirs', { fromSubscriptions: true });
      await answer(0, true);
      await waitFor(() => expect(leaving()).toBe(false));

      expect(mutate).toHaveBeenCalledTimes(1);
      expect(mutate).toHaveBeenCalledWith('StyleAddVariable', { category: COLORS, name: 'one', value: '#111' });
    });

    it('takes back an element the server refused and the edit made on it since', async () => {
      const mutate = vi.fn(() => Promise.resolve(refusal())) as unknown as Mutate;
      const { result } = run(mutate);
      const dispatch = vi.fn();
      const text: Element = {
        id: 'text',
        attributes: { content: 'a' },
        definition: { label: 'Text', type: 'text', rootId: 'home', parentId: 'home', styleSelectors: { base: '' } }
      };
      const add = {
        type: SchemaActions.SCHEMA_ADD_ELEMENT,
        to: 'home',
        data: text,
        dropPosition: 'inside' as const,
        initialItems: {}
      };
      const update = { type: SchemaActions.SCHEMA_UPDATE_ELEMENT, element: { ...text, attributes: { content: 'b' } } };

      result.current.enqueue({ kind: 'schema', action: add, prevState, state: prevState, dispatch });
      result.current.enqueue({ kind: 'schema', action: update, prevState, state: prevState, dispatch });

      await waitFor(() => expect(mutate).toHaveBeenCalledTimes(2));
      await waitFor(() => expect(dispatch).toHaveBeenLastCalledWith(reverted));
    });
  });
});
