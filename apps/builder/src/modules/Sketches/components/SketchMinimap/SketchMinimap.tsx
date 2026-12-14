import { useCallback, useMemo, useRef } from 'react';

import { boundsOf } from '../../helpers/viewport';

import type { Viewport } from '../../helpers/viewport';
import type { Sketch, SketchPage } from '@plitzi/sdk-shared/sketch';
import type { MouseEvent } from 'react';

export type SketchMinimapProps = {
  sketch: Sketch;
  pages: Record<string, SketchPage>;
  viewport: Viewport;
  /** The surface's size on screen: what the view shows of the sketch. */
  size: { width: number; height: number };
  onCenter: (x: number, y: number) => void;
};

const WIDTH = 200;
const HEIGHT = 130;
const MARGIN = 200;

/** The whole sketch in a corner: its pages, notes and references, and where the view is — a click takes it there. */
const SketchMinimap = ({ sketch, pages, viewport, size, onCenter }: SketchMinimapProps) => {
  const svg = useRef<SVGSVGElement>(null);
  const boxes = useMemo(
    () => [
      ...sketch.pageIds.flatMap(id => (Object.hasOwn(pages, id) ? [{ ...pages[id], kind: 'page' as const }] : [])),
      ...sketch.notes.map(note => ({ ...note, kind: 'note' as const })),
      ...sketch.references.map(reference => ({ ...reference, kind: 'reference' as const }))
    ],
    [pages, sketch.notes, sketch.pageIds, sketch.references]
  );
  const view = {
    x: -viewport.x / viewport.zoom,
    y: -viewport.y / viewport.zoom,
    width: size.width / viewport.zoom,
    height: size.height / viewport.zoom
  };
  const all = boundsOf([...boxes, view]);
  const frame = {
    x: all.x - MARGIN,
    y: all.y - MARGIN,
    width: all.width + MARGIN * 2,
    height: all.height + MARGIN * 2
  };

  const handleClick = useCallback(
    (e: MouseEvent<SVGSVGElement>) => {
      const rect = svg.current?.getBoundingClientRect();
      if (!rect) {
        return;
      }

      onCenter(
        frame.x + ((e.clientX - rect.left) / rect.width) * frame.width,
        frame.y + ((e.clientY - rect.top) / rect.height) * frame.height
      );
    },
    [frame.height, frame.width, frame.x, frame.y, onCenter]
  );

  return (
    <svg
      ref={svg}
      role="img"
      aria-label="The whole sketch: click to go there"
      className="border-ui-line bg-ui-panel absolute right-3 bottom-3 z-10 cursor-pointer rounded-lg border shadow-md"
      width={WIDTH}
      height={HEIGHT}
      viewBox={`${String(frame.x)} ${String(frame.y)} ${String(frame.width)} ${String(frame.height)}`}
      preserveAspectRatio="xMidYMid meet"
      onClick={handleClick}
    >
      {boxes.map(box => (
        <rect
          key={`${box.kind}:${box.id}`}
          x={box.x}
          y={box.y}
          width={box.width}
          height={box.height}
          className={box.kind === 'page' ? 'fill-zinc-400' : box.kind === 'note' ? 'fill-amber-300' : 'fill-zinc-300'}
        />
      ))}
      <rect
        x={view.x}
        y={view.y}
        width={view.width}
        height={view.height}
        className="fill-sky-500/10 stroke-sky-500"
        strokeWidth={frame.width / WIDTH}
      />
    </svg>
  );
};

export default SketchMinimap;
