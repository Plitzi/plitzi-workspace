import clsx from 'clsx';
import { useCallback, useRef } from 'react';

import { thumbOf, topAfterDrag } from './compare';

import type { PointerEvent as ReactPointerEvent } from 'react';

export type PageScrollbarProps = {
  /** Which outer edge of the block it is drawn on: the draft's left, the branch's right. */
  edge: 'left' | 'right';
  /** Where the page is scrolled to, how tall it is and how much of it is seen at once — in the page's own pixels. */
  top: number;
  total: number;
  viewport: number;
  /** How long the track is on screen. */
  track: number;
  onScrollTo: (top: number) => void;
};

/**
 * A page's scrollbar on the outer edge of the two set side by side — the draft's left, the branch's right: their own
 * are put out of sight, so the middle stays quiet. Drawn from what the page says, and dragged, it asks it to scroll.
 */
const PageScrollbar = ({ edge, top, total, viewport, track, onScrollTo }: PageScrollbarProps) => {
  const drag = useRef<{ y: number; top: number } | undefined>(undefined);
  const thumb = thumbOf({ top, total, viewport, track });

  const handleDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { y: event.clientY, top };
    },
    [top]
  );

  const handleMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (!drag.current || !thumb) {
        return;
      }

      onScrollTo(
        topAfterDrag(drag.current.top, event.clientY - drag.current.y, { total, viewport, track, size: thumb.size })
      );
    },
    [onScrollTo, thumb, total, track, viewport]
  );

  const handleUp = useCallback(() => {
    drag.current = undefined;
  }, []);

  if (!thumb) {
    return null;
  }

  return (
    <div className={clsx('absolute top-0 z-10 h-full w-2.5', edge === 'left' ? 'left-0' : 'right-0')} aria-hidden>
      <div
        className="bg-ui-line-strong hover:bg-ui-fg-subtle absolute left-0.5 w-1.5 cursor-grab rounded-full active:cursor-grabbing"
        style={{ top: thumb.offset, height: thumb.size }}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
      />
    </div>
  );
};

export default PageScrollbar;
