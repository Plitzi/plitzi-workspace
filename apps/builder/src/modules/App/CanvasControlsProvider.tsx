import { useMemo, useState } from 'react';

import CanvasControlsContext from './CanvasControlsContext';

import type { CanvasControls } from './CanvasControlsContext';
import type { ReactNode } from 'react';

export type CanvasControlsProviderProps = { children: ReactNode };

/** Carries the controls of what is in the canvas's place up to the header that shows them. */
const CanvasControlsProvider = ({ children }: CanvasControlsProviderProps) => {
  const [controls, setControls] = useState<CanvasControls>();
  const value = useMemo(() => ({ ...(controls ? { controls } : {}), setControls }), [controls]);

  return <CanvasControlsContext value={value}>{children}</CanvasControlsContext>;
};

export default CanvasControlsProvider;
