import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { useCallback, useEffect, useReducer } from 'react';

import { historyReducer } from '../helpers/history';
import { starterSketch } from '../helpers/sample';
import { parseSketch } from '../helpers/storedSketch';

import type { SketchHistory } from '../helpers/history';
import type { SketchAction } from '../helpers/sketchState';
import type { Sketch } from '../model';

export type UseSketch = {
  sketch: Sketch;
  /** A change, one step of undo — or merged into the last one of the same `mergeKey` (the keystrokes of one field). */
  change: (action: SketchAction, mergeKey?: string) => void;
  /** Ends a run of merged changes: a field left. */
  seal: () => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  /** The sketch kept in this browser could not be read, and a new one was started. */
  discarded: boolean;
};

/**
 * A space's sketch while this step of RFC 0022 keeps it in the browser (`storageKey`, one per space): read back and
 * checked whole as the editor opens, written after every change. Undo is the editor's own, as the builder's is.
 */
const useSketch = (storageKey: string): UseSketch => {
  const [stored, setStored] = useStorage<unknown>(storageKey, null);
  const [{ history, discarded }, dispatch] = useReducer(
    (state: { history: SketchHistory; discarded: boolean }, action: Parameters<typeof historyReducer>[1]) => ({
      ...state,
      history: historyReducer(state.history, action)
    }),
    stored,
    (initial: unknown) => {
      const read = parseSketch(initial);

      return {
        history: { past: [], present: read ?? starterSketch(), future: [] },
        discarded: initial !== null && read === undefined
      };
    }
  );

  useEffect(() => {
    setStored(history.present);
  }, [history.present, setStored]);

  const change = useCallback(
    (action: SketchAction, mergeKey?: string) => dispatch({ type: 'change', action, mergeKey }),
    []
  );

  const seal = useCallback(() => dispatch({ type: 'seal' }), []);

  const undo = useCallback(() => dispatch({ type: 'undo' }), []);

  const redo = useCallback(() => dispatch({ type: 'redo' }), []);

  return {
    sketch: history.present,
    change,
    seal,
    undo,
    redo,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    discarded
  };
};

export default useSketch;
