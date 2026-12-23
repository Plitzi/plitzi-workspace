import { useToast } from '@plitzi/plitzi-ui/Toast';
import { useCallback, useMemo, useReducer, useRef } from 'react';

import { isUserEdit } from '@plitzi/sdk-shared/helpers';
import { useBuilderStoreGetter } from '@plitzi/sdk-shared/store';

import { changedSince, clashNotice, hasEffect, stepOf } from './helpers';
import UndoableContext from './UndoableContext';
import UndoableReducer, { initialState } from './UndoableReducer';

import type { UndoableChange, UndoableContextValue, UndoableGesture } from './UndoableContext';
import type { ReactNode } from 'react';

export type UndoableContextProducerProps = {
  children?: ReactNode;
};

const UndoableContextProducer = ({ children }: UndoableContextProducerProps) => {
  const [undoable, dispatchUndoable] = useReducer(UndoableReducer, initialState);
  const undoableRef = useRef(undoable);
  undoableRef.current = undoable;

  const { addToast } = useToast();
  const getSchema = useBuilderStoreGetter('schema');
  const getStyle = useBuilderStoreGetter('style');

  /**
   * Takes a step of the history, on the document as it is now: the change alone goes back or forth, and what others
   * did since stays. Where they changed the very same part, the step would take their work: it is not taken, and said.
   */
  const takeStep = useCallback(
    (gesture: UndoableGesture, step: 'undo' | 'redo'): boolean => {
      const steps = (step === 'undo' ? gesture.toReversed() : gesture).map(change => ({
        kind: change.kind,
        ...stepOf(change, step)
      }));
      const now = { schema: getSchema(), style: getStyle() };
      // What the gesture itself changed twice is not somebody else's: only its last change is what is there now.
      const checked = new Set<string>();
      const clashes = steps.flatMap(({ kind, entries }) => {
        const fresh = entries.filter(entry => !checked.has(`${entry.kind} ${entry.id}`));
        fresh.forEach(entry => checked.add(`${entry.kind} ${entry.id}`));

        return changedSince(kind, fresh, now);
      });
      if (clashes.length > 0) {
        addToast(clashNotice(clashes, step), { appeareance: 'warning', autoDismiss: true, placement: 'top-right' });

        return false;
      }

      steps.forEach(({ dispatch }) => dispatch());

      return true;
    },
    [addToast, getSchema, getStyle]
  );

  // Whatever is dispatched before the act that dispatched it is over is one gesture: a handler runs to its end before
  // any microtask does.
  const inGestureRef = useRef(false);
  const undoableAddUndo = useCallback(
    (change: UndoableChange) => {
      dispatchUndoable({ type: 'undoableAddUndo', change, sameGesture: inGestureRef.current });
      if (!inGestureRef.current) {
        inGestureRef.current = true;
        queueMicrotask(() => (inGestureRef.current = false));
      }
    },
    [dispatchUndoable]
  );

  const undoableUndo = useCallback(() => {
    const { canUndo, past, future } = undoableRef.current;
    if (canUndo) {
      const previous = past.pop();
      if (!previous) {
        return;
      }

      const taken = takeStep(previous, 'undo');
      dispatchUndoable({ type: 'undoableUndo', past, future: taken ? [...future, previous] : future });
    }
  }, [dispatchUndoable, takeStep]);

  const undoableRedo = useCallback(() => {
    const { canRedo, past, future } = undoableRef.current;
    if (canRedo) {
      const next = future.pop();
      if (!next) {
        return;
      }

      const taken = takeStep(next, 'redo');
      dispatchUndoable({ type: 'undoableRedo', past: taken ? [...past, next] : past, future });
    }
  }, [dispatchUndoable, takeStep]);

  /**
   * What the history remembers: this session's own edits. It hears every action — another person's, an agent's, the
   * queue putting back what a refused write left — and keeps none of those: they are not this person's to undo. Nor a
   * step through the history itself, which is where the history already is. A write refused is forgotten: it is off the
   * document, and taking it back was a press that did nothing.
   */
  const remember = useCallback(
    (change: UndoableChange) => {
      if (change.action.queryFailed) {
        const { past, future } = undoableRef.current;
        const held = (gestures: UndoableGesture[], step: 'undo' | 'redo') =>
          gestures
            .map(gesture =>
              gesture.filter(each => each.kind !== change.kind || hasEffect(each, step, change.nextState))
            )
            .filter(gesture => gesture.length > 0);
        dispatchUndoable({ type: 'undoableForget', past: held(past, 'undo'), future: held(future, 'redo') });

        return;
      }

      const isStep = 'step' in change.action && change.action.step !== undefined;
      if (isUserEdit(change.action) && !isStep) {
        undoableAddUndo(change);
      }
    },
    [undoableAddUndo]
  );

  const undoableSchema = useCallback<UndoableContextValue['undoableSchema']>(
    (prevState, nextState, dispatch, action) => remember({ kind: 'schema', prevState, nextState, dispatch, action }),
    [remember]
  );

  const undoableStyle = useCallback<UndoableContextValue['undoableStyle']>(
    (prevState, nextState, dispatch, action) => remember({ kind: 'style', prevState, nextState, dispatch, action }),
    [remember]
  );

  const { canUndo, canRedo } = undoable;

  const undoableValue = useMemo(
    () => ({
      canUndo,
      canRedo,
      dispatchUndoable,
      undoableAddUndo,
      undoableUndo,
      undoableRedo,
      undoableSchema,
      undoableStyle
    }),
    [canUndo, canRedo, dispatchUndoable, undoableAddUndo, undoableUndo, undoableRedo, undoableSchema, undoableStyle]
  );

  return <UndoableContext value={undoableValue}>{children}</UndoableContext>;
};

export default UndoableContextProducer;
