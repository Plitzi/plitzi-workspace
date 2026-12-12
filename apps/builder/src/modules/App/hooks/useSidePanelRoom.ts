import { useEffect, useState } from 'react';

/** Below it, a window has no room for two side panels at their full widths and a canvas to work on between them. */
export const NARROW_WINDOW = 1280;

export type SidePanelRoom = { minWidth: number; maxWidth: number };

/**
 * The widths a side panel may take for a window `windowWidth` wide: as the person sets them (`min` to 800 px) on a wide
 * one; on a narrow one (a laptop at 1080 px) its `share` of it at most, from a smaller least — both open, half the
 * window is left to the canvas. The width the person kept is held again once the window is wide.
 */
export const sidePanelRoom = (windowWidth: number, min: number, narrowMin: number, share: number): SidePanelRoom =>
  windowWidth >= NARROW_WINDOW
    ? { minWidth: min, maxWidth: 800 }
    : { minWidth: narrowMin, maxWidth: Math.max(narrowMin, Math.round(windowWidth * share)) };

const currentWidth = () => (typeof window === 'undefined' ? NARROW_WINDOW : window.innerWidth);

/** `sidePanelRoom` for this window, as it is resized. */
const useSidePanelRoom = (min: number, narrowMin: number, share: number): SidePanelRoom => {
  const [windowWidth, setWindowWidth] = useState(currentWidth);

  useEffect(() => {
    const handleResize = () => setWindowWidth(currentWidth());
    window.addEventListener('resize', handleResize);

    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return sidePanelRoom(windowWidth, min, narrowMin, share);
};

export default useSidePanelRoom;
