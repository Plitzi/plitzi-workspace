import { useMemo, useState } from 'react';

import CanvasControlsContext from './CanvasControlsContext';

import type { CanvasControls } from './CanvasControlsContext';
import type { CanvasView } from '@pmodules/Builder/helpers/canvasView';
import type { ReactNode } from 'react';

export type CanvasControlsProviderProps = { children: ReactNode };

/** Carries the controls of what is in the canvas's place up to the header that shows them. */
const CanvasControlsProvider = ({ children }: CanvasControlsProviderProps) => {
  const [controls, setControls] = useState<CanvasControls>();
  const [view, setView] = useState<CanvasView>();
  const value = useMemo(
    () => ({ ...(controls ? { controls } : {}), setControls, ...(view ? { view } : {}), setView }),
    [controls, view]
  );

  return <CanvasControlsContext value={value}>{children}</CanvasControlsContext>;
};

export default CanvasControlsProvider;
