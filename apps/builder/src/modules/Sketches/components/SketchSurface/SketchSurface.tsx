import { useCallback, useMemo } from 'react';

import CanvasGround from '@pmodules/Builder/components/CanvasGround';

import SketchPageView from './components/SketchPageView';
import { groundOf } from '../../helpers/viewport';

import type { Viewport } from '../../helpers/viewport';
import type { Sketch, SketchBox, SketchSelection } from '../../model';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';

export type SketchSurfaceProps = {
  ref: RefObject<HTMLDivElement | null>;
  sketch: Sketch;
  viewport: Viewport;
  selection: SketchSelection;
  customCss: string;
  onPanStart: (e: ReactPointerEvent<HTMLElement>) => void;
  /** The last pan moved: the click that ends it keeps the selection. */
  panned: RefObject<boolean>;
  onSelect: (pageId: string | undefined, objectIds: readonly string[], additive: boolean) => void;
  onPlace: (pageId: string, boxes: Record<string, SketchBox>) => void;
  onMovePage: (pageId: string, x: number, y: number) => void;
  measure: { start: () => void; stop: () => void };
};

/** The open sketch: an endless surface, its pages laid where they sit on it, panned and zoomed as one. */
const SketchSurface = ({
  ref,
  sketch,
  viewport,
  selection,
  customCss,
  onPanStart,
  panned,
  onSelect,
  onPlace,
  onMovePage,
  measure
}: SketchSurfaceProps) => {
  const handleClick = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (e.target === e.currentTarget && !panned.current) {
        onSelect(undefined, [], false);
      }
    },
    [onSelect, panned]
  );

  const ground = useMemo(() => groundOf(viewport), [viewport]);

  return (
    <CanvasGround
      ref={ref}
      className="absolute inset-0 touch-none overflow-hidden select-none"
      style={ground}
      onPointerDown={onPanStart}
      onPointerUp={handleClick}
    >
      <div
        className="pointer-events-none absolute top-0 left-0 origin-top-left *:pointer-events-auto"
        style={{
          transform: `translate(${String(viewport.x)}px, ${String(viewport.y)}px) scale(${String(viewport.zoom)})`
        }}
      >
        {sketch.pages.map(page => (
          <SketchPageView
            key={page.id}
            page={page}
            zoom={viewport.zoom}
            selectedIds={selection?.pageId === page.id ? selection.objectIds : undefined}
            customCss={customCss}
            onSelect={onSelect}
            onPlace={onPlace}
            onMovePage={onMovePage}
            measure={measure}
          />
        ))}
      </div>
    </CanvasGround>
  );
};

export default SketchSurface;
