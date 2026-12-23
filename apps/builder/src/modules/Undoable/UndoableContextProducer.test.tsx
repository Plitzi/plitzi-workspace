import { act, render } from '@testing-library/react';
import { use } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { StoreProvider } from '@plitzi/nexus/react';

import UndoableContext from './UndoableContext';
import UndoableContextProducer from './UndoableContextProducer';

import type { UndoableContextValue } from './UndoableContext';
import type { Schema } from '@plitzi/sdk-shared';

vi.mock('@plitzi/plitzi-ui/Toast', () => ({ useToast: () => ({ addToast: () => undefined }) }));

const snapshot = { flat: {} } as Schema;

const renderProducer = () => {
  let undoable!: UndoableContextValue;
  const Probe = () => {
    undoable = use(UndoableContext);

    return null;
  };

  render(
    <StoreProvider value={{ schema: snapshot, style: { platform: { desktop: {}, tablet: {}, mobile: {} } } }}>
      <UndoableContextProducer>
        <Probe />
      </UndoableContextProducer>
    </StoreProvider>
  );

  return () => undoable;
};

// What the reducers hand the middleware: the state on either side of the action, the dispatch to replay it with, and
// the action itself.
const dispatchThrough = (undoable: UndoableContextValue, action: Parameters<typeof undoable.undoableSchema>[3]) =>
  act(() => undoable.undoableSchema(snapshot, snapshot, vi.fn(), action));

const undo = (undoable: () => UndoableContextValue) => act(() => undoable().undoableUndo());

describe('what the undo history remembers', () => {
  it('records the edits this session makes', () => {
    const undoable = renderProducer();

    dispatchThrough(undoable(), { type: 'SCHEMA_UPDATE_ELEMENT', element: snapshot.flat.a });

    expect(undoable().canUndo).toBe(true);
  });

  // It was dropped whole at the first edit of anybody else: two people on a space never had an undo.
  it('keeps them when another session edits the space, and does not take that edit for its own', () => {
    const undoable = renderProducer();

    dispatchThrough(undoable(), { type: 'SCHEMA_UPDATE', schema: snapshot, fromSubscriptions: true });
    expect(undoable().canUndo).toBe(false);

    dispatchThrough(undoable(), { type: 'SCHEMA_UPDATE_ELEMENT', element: snapshot.flat.a });
    dispatchThrough(undoable(), { type: 'SCHEMA_UPDATE', schema: snapshot, fromSubscriptions: true });
    expect(undoable().canUndo).toBe(true);
  });

  // The first style of an element makes its class and puts it on: undone by halves, the class stayed with nobody in it.
  it('takes back what one act did in one step, and the act before it in another', async () => {
    const undoable = renderProducer();
    const edit = () => dispatchThrough(undoable(), { type: 'SCHEMA_UPDATE_ELEMENT', element: snapshot.flat.a });

    edit();
    await Promise.resolve();
    edit();
    edit();
    await Promise.resolve();

    undo(undoable);
    expect(undoable()).toMatchObject({ canUndo: true, canRedo: true });
    undo(undoable);
    expect(undoable().canUndo).toBe(false);
  });

  it('does not record the queue putting back a rejected mutation', () => {
    const undoable = renderProducer();

    dispatchThrough(undoable(), { type: 'SCHEMA_UPDATE', schema: snapshot, queryFailed: true });

    expect(undoable().canUndo).toBe(false);
  });
});
