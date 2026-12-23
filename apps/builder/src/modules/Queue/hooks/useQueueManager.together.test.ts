import { CombinedGraphQLErrors, ServerError } from '@apollo/client/errors';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { SchemaActions, SchemaReducer } from '@plitzi/sdk-schema';
import { EMPTY_SCHEMA } from '@plitzi/sdk-shared/schema';

import useQueueManager from './useQueueManager';

import type { UseQueueManagerProps } from './useQueueManager';
import type { SchemaReducerActions } from '@plitzi/sdk-schema';
import type { Element, Schema } from '@plitzi/sdk-shared';

type Mutate = UseQueueManagerProps['mutate'];
type Answer = { success: boolean; error?: Error };

const element = (id: string, parentId: string | undefined, attributes: Record<string, unknown>): Element => ({
  id,
  attributes,
  definition: {
    label: id,
    type: parentId ? 'container' : 'page',
    rootId: 'home',
    ...(parentId ? { parentId } : {}),
    items: [],
    styleSelectors: { base: '' }
  }
});

const hero = element('hero', 'home', { title: 'Before', note: 'Before' });
const home = element('home', undefined, { name: 'Home' });
const opened: Schema = {
  ...EMPTY_SCHEMA.schema,
  flat: { home: { ...home, definition: { ...home.definition, items: ['hero'] } }, hero },
  pages: ['home']
};

/** A canvas whose edits the queue hears, as the schema's middleware tells it. */
const builder = (mutate: Mutate, props: Partial<UseQueueManagerProps> = {}) => {
  const onLost = vi.fn();
  const { result } = renderHook(() => useQueueManager({ delay: 0, retryTimeout: 0, mutate, onLost, ...props }));
  let canvas = opened;
  const dispatch = (action: SchemaReducerActions) => {
    const before = canvas;
    canvas = SchemaReducer(canvas, structuredClone(action));
    if (!action.queryFailed) {
      result.current.enqueue({ kind: 'schema', action, prevState: before, state: canvas, dispatch });
    }
  };

  return { result, dispatch, onLost, shown: () => canvas };
};

const update = (attributes: Record<string, unknown>, fromSubscriptions = false): SchemaReducerActions => ({
  type: SchemaActions.SCHEMA_UPDATE_ELEMENT,
  element: { ...hero, attributes: { ...hero.attributes, ...attributes } },
  ...(fromSubscriptions ? { fromSubscriptions } : {})
});

const failing = (error: Error, times: number) => {
  const mutate = vi.fn<() => Promise<Answer>>(() => Promise.resolve({ success: true }));
  for (let i = 0; i < times; i++) {
    mutate.mockResolvedValueOnce({ success: false, error });
  }

  return mutate;
};

const refused = (code: string) => new CombinedGraphQLErrors({ errors: [{ message: 'Refused', extensions: { code } }] });

const inTrouble = (statusCode: number) =>
  new ServerError('In trouble', { response: new Response(null, { status: statusCode }), bodyText: '' });

describe('useQueueManager, with a connection that fails', () => {
  // One request held open for ever held every edit after it, and only a spinner said so.
  it('asks again when an answer never comes, and goes on with what was made after', async () => {
    const mutate = vi.fn<() => Promise<Answer>>(() => Promise.resolve({ success: true }));
    mutate.mockImplementationOnce(() => new Promise(() => {}));
    const { result, dispatch, onLost } = builder(mutate, { answerTimeout: 20 });

    act(() => dispatch(update({ title: 'Mine' })));
    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(2));
    act(() => dispatch(update({ note: 'After' })));
    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(3));
    await waitFor(() => expect(result.current.processing).toBe(false));

    expect(onLost).not.toHaveBeenCalled();
  });

  // A version saved while an edit was on its way said "Saved" and did not have it.
  it('says when everything made is stored, and that it is not while nothing answers', async () => {
    let answer = () => {};
    const mutate = vi.fn<() => Promise<Answer>>(
      () => new Promise(resolve => (answer = () => resolve({ success: true })))
    );
    const { result, dispatch } = builder(mutate);
    await expect(result.current.whenSaved(0)).resolves.toBe(true);

    act(() => dispatch(update({ title: 'Mine' })));
    await waitFor(() => expect(mutate).toHaveBeenCalledOnce());
    await expect(result.current.whenSaved(10)).resolves.toBe(false);

    const saved = result.current.whenSaved();
    act(() => answer());
    await expect(saved).resolves.toBe(true);
  });

  // One request cut by a train's tunnel took the edit off the canvas, for good.
  it('asks until something answers, and keeps the edit meanwhile, saying it is not saved', async () => {
    const mutate = failing(new TypeError('Failed to fetch'), 20);
    let release = () => {};
    mutate.mockImplementationOnce(() => new Promise(resolve => (release = () => resolve({ success: true }))));
    const { result, dispatch, onLost, shown } = builder(mutate, { maxRetries: 2 });

    act(() => dispatch(update({ title: 'Mine' })));
    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(21));
    expect(result.current.stalled).toBe(true);
    act(() => release());

    await waitFor(() => expect(result.current.processing).toBe(false));
    expect(result.current.stalled).toBe(false);
    expect(shown().flat.hero.attributes.title).toBe('Mine');
    expect(onLost).not.toHaveBeenCalled();
  });

  it('asks a server in trouble a few times only, and says the edit was lost', async () => {
    const mutate = failing(inTrouble(500), 20);
    const { dispatch, onLost, shown } = builder(mutate, { maxRetries: 2 });

    act(() => dispatch(update({ title: 'Mine' })));

    await waitFor(() => expect(onLost).toHaveBeenCalledTimes(1));
    expect(mutate).toHaveBeenCalledTimes(3);
    expect(shown().flat.hero.attributes.title).toBe('Before');
  });

  // A database restarting, or an update going out: nothing was refused, so nothing is given up.
  it('waits for a server that says it cannot answer now for as long as it takes', async () => {
    const mutate = failing(inTrouble(503), 6);
    const { dispatch, onLost, shown } = builder(mutate, { maxRetries: 2 });

    act(() => dispatch(update({ title: 'Mine' })));

    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(7));
    expect(onLost).not.toHaveBeenCalled();
    expect(shown().flat.hero.attributes.title).toBe('Mine');
  });

  it('never asks again what it was told it may not', async () => {
    const mutate = failing(inTrouble(401), 20);
    const { dispatch, onLost } = builder(mutate, { maxRetries: 2 });

    act(() => dispatch(update({ title: 'Mine' })));

    await waitFor(() => expect(onLost).toHaveBeenCalledTimes(1));
    expect(mutate).toHaveBeenCalledTimes(1);
  });

  // The first try was stored and only its answer lost: refused the second time, taking it back was wrong.
  it('reads what is saved again when a second try is refused, and takes nothing back', async () => {
    const mutate = failing(refused('NAME_TAKEN'), 1);
    mutate.mockReset();
    mutate
      .mockResolvedValueOnce({ success: false, error: new TypeError('Failed to fetch') })
      .mockResolvedValue({ success: false, error: refused('NAME_TAKEN') });
    const { result, dispatch, shown } = builder(mutate);

    act(() => dispatch(update({ title: 'Mine' })));

    await waitFor(() => expect(result.current.crossings).toBe(1));
    expect(shown().flat.hero.attributes.title).toBe('Mine');
  });
});

describe('useQueueManager, with somebody else on the canvas', () => {
  const saving = () => {
    let answer: (answer: Answer) => void = () => {};
    const mutate = vi.fn(() => new Promise<Answer>(resolve => (answer = resolve)));

    return { mutate, answer: (given: Answer) => act(async () => Promise.resolve(answer(given))) };
  };

  it('keeps what is being saved over an element somebody else sends whole, and asks for what the server holds', async () => {
    const { mutate, answer } = saving();
    const { result, dispatch, shown } = builder(mutate);

    act(() => dispatch(update({ title: 'Mine' })));
    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
    await act(async () => {
      dispatch(update({ note: 'Theirs' }, true));
      await Promise.resolve();
    });

    expect(shown().flat.hero.attributes).toEqual({ title: 'Mine', note: 'Theirs' });
    expect(result.current.crossings).toBe(1);
    await answer({ success: true });
  });

  it('sends what the element was before, for the server to put on only what changed', async () => {
    const { mutate, answer } = saving();
    const { dispatch } = builder(mutate);

    act(() => dispatch(update({ title: 'Mine' })));

    await waitFor(() =>
      expect(mutate).toHaveBeenCalledWith('SpaceUpdateElement', {
        element: { ...hero, attributes: { title: 'Mine', note: 'Before' } },
        before: hero
      })
    );
    await answer({ success: true });
  });

  it('takes others’ changes as they come while nothing of its own is about', async () => {
    const { result, dispatch } = builder(vi.fn());

    act(() => dispatch(update({ note: 'Theirs' }, true)));
    await act(async () => Promise.resolve());

    expect(result.current.crossings).toBe(0);
  });

  // Two people copied one element at once: both copies took its next name, and the second one's was lost.
  it('adds a copy again under another name when somebody took its first', async () => {
    const mutate = failing(refused('NAME_TAKEN'), 1);
    const { dispatch, onLost, shown } = builder(mutate);
    const inner = element('inner-2', 'hero-2', { bound: true });
    const copy = element('hero-2', 'home', { title: 'Before' });

    act(() =>
      dispatch({
        type: SchemaActions.SCHEMA_ADD_ELEMENT,
        to: 'home',
        data: { ...copy, definition: { ...copy.definition, items: ['inner-2'] } },
        dropPosition: 'inside',
        initialItems: { 'inner-2': inner }
      })
    );

    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(shown().flat.home.definition.items).toEqual(['hero', 'hero-3']));
    expect(shown().flat['hero-3'].definition.items).toEqual(['inner-3']);
    expect(shown().flat['inner-3'].definition.parentId).toBe('hero-3');
    expect(shown().flat['hero-2']).toBeUndefined();
    expect(onLost).not.toHaveBeenCalled();
  });
});
