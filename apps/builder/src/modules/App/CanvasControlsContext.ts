import { createContext } from 'react';

/**
 * What is drawn in the canvas's place, when it is not the page's canvas, says how it is looked at and undone: the
 * header's zoom and its undo and redo then work on it — one set of controls in the builder, never a second set in
 * the view. A sketch is one.
 */
export type CanvasControls = {
  zoom: number;
  setZoom: (zoom: number) => void;
  /** The zooms offered in the header's list. */
  zoomLevels: readonly number[];
  /** Shows everything there is, offered beside the zooms. */
  fit?: () => void;
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
};

export type CanvasControlsContextValue = {
  /** The controls of what is in the canvas's place; none while it is the page's canvas. */
  controls?: CanvasControls;
  setControls: (controls: CanvasControls | undefined) => void;
};

const CanvasControlsContext = createContext<CanvasControlsContextValue>({ setControls: () => undefined });

export default CanvasControlsContext;
