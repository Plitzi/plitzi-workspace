import type { UndoableChange, UndoableGesture } from './UndoableContext';

export type UndoableReducerActions =
  /** `sameGesture`: made by the same act as the last one, so it is undone and redone with it. */
  | { type: 'undoableAddUndo'; change: UndoableChange; sameGesture?: boolean }
  | { type: 'undoableForget'; past: UndoableGesture[]; future: UndoableGesture[] }
  | { type: 'undoableUndo'; past: UndoableGesture[]; future: UndoableGesture[] }
  | { type: 'undoableRedo'; past: UndoableGesture[]; future: UndoableGesture[] };

export type UndoableState = {
  past: UndoableGesture[];
  future: UndoableGesture[];
  canUndo: boolean;
  canRedo: boolean;
};

export const initialState: UndoableState = {
  past: [],
  future: [],
  canUndo: false,
  canRedo: false
};

const UndoableReducer = (state: UndoableState = initialState, action: UndoableReducerActions): UndoableState => {
  switch (action.type) {
    case 'undoableAddUndo': {
      const last = action.sameGesture ? state.past.at(-1) : undefined;
      const newPast = last ? [...state.past.slice(0, -1), [...last, action.change]] : [...state.past, [action.change]];

      return {
        past: newPast,
        future: [],
        canUndo: newPast.length > 0,
        canRedo: false
      };
    }

    case 'undoableForget':
    case 'undoableUndo':
    case 'undoableRedo': {
      return {
        past: action.past,
        future: action.future,
        canUndo: action.past.length > 0,
        canRedo: action.future.length > 0
      };
    }

    default:
      return state;
  }
};

export default UndoableReducer;
