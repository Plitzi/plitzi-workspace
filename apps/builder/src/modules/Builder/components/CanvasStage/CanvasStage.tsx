import clsx from 'clsx';
import { use, useEffect, useLayoutEffect, useRef } from 'react';

import AppContext from '@pmodules/App/AppContext';
import CanvasControlsContext from '@pmodules/App/CanvasControlsContext';

import useCanvasView from './useCanvasView';

import type { DisplayMode } from '@plitzi/sdk-shared';
import type { ReactNode, RefObject } from 'react';

export type CanvasStageProps = {
  children: ReactNode;
  /** The bar over the canvas, as wide as it. */
  header?: ReactNode;
  /** Drawn over the canvas at the builder's own size, whatever the page's: never part of the page. */
  over?: ReactNode;
  /** The canvas's frame: what is drawn over the page, inside it, reads how much it is scaled to keep its own size. */
  frame: RefObject<HTMLIFrameElement | null>;
  displayMode: DisplayMode;
  /** Laid out at its device's width and scaled to its room; else as large as whoever places it says. */
  fitted: boolean;
  /** The one the header's zoom is about: how it is drawn is said there. */
  main?: boolean;
  /** Its frame drawn by whoever places it: no shadow, no margin. */
  bare?: boolean;
  onEnter?: () => void;
  onLeave?: () => void;
};

/** The narrowest the bar over the canvas is: a phone zoomed out left it no room for the page's name. */
const HEADER_WIDTH = 393;

/**
 * Where the canvas is drawn: its page laid out at a real width for its device and scaled to the room there is, the
 * frame as a whole — so everything drawn in it (the selection, the pins, others' cursors) is scaled with the page and
 * measured in the page's own pixels.
 */
const CanvasStage = ({
  children,
  header,
  over,
  frame,
  displayMode,
  fitted,
  main = false,
  bare = false,
  onEnter,
  onLeave
}: CanvasStageProps) => {
  const room = useRef<HTMLDivElement>(null);
  const { zoom } = use(AppContext);
  const { setView } = use(CanvasControlsContext);
  const view = useCanvasView(room, { displayMode, zoom, fitted });
  const { width, scale = 1 } = view ?? {};
  const drawn = width === undefined ? undefined : width * scale;

  // Put on again each time the frame loads a document, which replaces the root.
  useLayoutEffect(() => {
    const element = frame.current;
    const say = (): void =>
      element?.contentDocument?.querySelector<HTMLElement>(':root')?.style.setProperty('--canvas-scale', String(scale));
    say();
    element?.addEventListener('load', say);

    return () => element?.removeEventListener('load', say);
  }, [frame, scale]);

  useEffect(() => {
    if (main && width !== undefined) {
      setView({ width, scale });
    }
  }, [main, scale, setView, width]);

  return (
    <div ref={room} className="flex min-h-0 w-full min-w-0 grow basis-0 flex-col">
      <div
        className={clsx('mx-auto flex min-h-0 w-full grow flex-col', { 'mb-2 shadow': !bare })}
        style={drawn === undefined ? undefined : { maxWidth: header ? Math.max(drawn, HEADER_WIDTH) : drawn }}
      >
        {header}
        <div
          id="builder-area"
          className="relative flex h-full min-h-0 w-full flex-col"
          onMouseEnter={onEnter}
          onMouseLeave={onLeave}
        >
          <div
            className={clsx('flex min-h-0 grow flex-col', {
              // Fitted, it is as wide as its room to the fraction: nothing to scroll, no bar for a rounding.
              'overflow-hidden': drawn !== undefined && zoom === 'fit',
              'overflow-x-auto overflow-y-hidden': drawn !== undefined && zoom !== 'fit'
            })}
          >
            <div
              className="relative mx-auto h-full w-full shrink-0"
              style={drawn === undefined ? undefined : { width: drawn }}
            >
              <div
                className="absolute top-0 left-0 h-full w-full origin-top-left"
                style={
                  view === undefined
                    ? undefined
                    : {
                        width,
                        height: `${String(100 / scale)}%`,
                        transform: scale === 1 ? undefined : `scale(${String(scale)})`
                      }
                }
              >
                {children}
              </div>
            </div>
          </div>
          {over}
        </div>
      </div>
    </div>
  );
};

export default CanvasStage;
