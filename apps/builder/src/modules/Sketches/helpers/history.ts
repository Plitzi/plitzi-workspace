import { sketchReducer } from './sketchState';

import type { SketchAction } from './sketchState';
import type { Sketch } from '../model';

/** How many steps back undo reaches. */
export const HISTORY_DEPTH = 100;

/**
 * A sketch and the steps either side of it. `mergeKey` is the last change's, when it may take in the next one of the
 * same key — the keystrokes of one field are one step, not one each.
 */
export type SketchHistory = { past: Sketch[]; present: Sketch; future: Sketch[]; mergeKey?: string };

export type HistoryAction =
  | { type: 'change'; action: SketchAction; mergeKey?: string }
  | { type: 'undo' }
  | { type: 'redo' }
  /** Ends a run of merged changes: what comes next is a step of its own, though of the same key. */
  | { type: 'seal' };

export const historyReducer = (history: SketchHistory, action: HistoryAction): SketchHistory => {
  switch (action.type) {
    case 'change': {
      const present = sketchReducer(history.present, action.action);
      if (present === history.present) {
        return history;
      }

      if (action.mergeKey !== undefined && action.mergeKey === history.mergeKey) {
        return { ...history, present };
      }

      return {
        past: [...history.past, history.present].slice(-HISTORY_DEPTH),
        present,
        future: [],
        mergeKey: action.mergeKey
      };
    }
    case 'undo': {
      const previous = history.past.at(-1);

      return previous
        ? { past: history.past.slice(0, -1), present: previous, future: [history.present, ...history.future] }
        : history;
    }
    case 'redo': {
      const next = history.future.at(0);

      return next
        ? { past: [...history.past, history.present], present: next, future: history.future.slice(1) }
        : history;
    }
    case 'seal':
      return history.mergeKey === undefined ? history : { ...history, mergeKey: undefined };
  }
};
