import { use, useEffect } from 'react';

import CanvasControlsContext from '../CanvasControlsContext';

import type { CanvasControls } from '../CanvasControlsContext';

/** Hands the header the controls of a view drawn in the canvas's place, while it is: taken back as it closes. */
const useCanvasControls = (controls: CanvasControls): void => {
  const { setControls } = use(CanvasControlsContext);

  useEffect(() => {
    setControls(controls);
  }, [controls, setControls]);

  useEffect(() => () => setControls(undefined), [setControls]);
};

export default useCanvasControls;
