import { useEffect, useState } from 'react';

/** Below it, a window has no room for two side panels at their full widths and a canvas to work on between them. */
export const NARROW_WINDOW = 1280;

export type SidePanelRoom = { minWidth: number; maxWidth: number };

/**
 * The widths a side panel may take for a window `windowWidth` wide: as the person sets them (`min` to 800 px) on a wide
 * one; on a narrow one (a laptop at 1080 px) its `share` of it at most — and never less than `min`, under which a panel
 * is there and cannot be read. The width the person kept is held again once the window is wide.
 */
export const sidePanelRoom = (windowWidth: number, min: number, share: number): SidePanelRoom => ({
  minWidth: min,
  maxWidth: windowWidth >= NARROW_WINDOW ? 800 : Math.max(min, Math.round(windowWidth * share))
});

const currentWidth = () => (typeof window === 'undefined' ? NARROW_WINDOW : window.innerWidth);

/** `sidePanelRoom` for this window, as it is resized. */
const useSidePanelRoom = (min: number, share: number): SidePanelRoom => {
  const [windowWidth, setWindowWidth] = useState(currentWidth);

  useEffect(() => {
    const handleResize = () => setWindowWidth(currentWidth());
    window.addEventListener('resize', handleResize);

    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return sidePanelRoom(windowWidth, min, share);
};

export default useSidePanelRoom;
