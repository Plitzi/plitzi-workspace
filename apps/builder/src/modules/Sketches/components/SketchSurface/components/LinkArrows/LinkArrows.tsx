import { useMemo } from 'react';

import { linkArrowsOf } from '../../../../helpers/links';

import type { SketchPage } from '@plitzi/sdk-shared/sketch';

export type LinkArrowsProps = {
  pages: readonly SketchPage[];
  zoom: number;
};

/** The sketch's links drawn as arrows, from the object that leads somewhere to the page it goes to: a flow's map. */
const LinkArrows = ({ pages, zoom }: LinkArrowsProps) => {
  const arrows = useMemo(() => linkArrowsOf(pages), [pages]);
  if (arrows.length === 0) {
    return null;
  }

  const left = Math.min(...arrows.flatMap(arrow => [arrow.from.x, arrow.to.x])) - 40;
  const top = Math.min(...arrows.flatMap(arrow => [arrow.from.y, arrow.to.y])) - 40;
  const right = Math.max(...arrows.flatMap(arrow => [arrow.from.x, arrow.to.x])) + 40;
  const bottom = Math.max(...arrows.flatMap(arrow => [arrow.from.y, arrow.to.y])) + 40;

  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute overflow-visible text-sky-500"
      style={{ left, top, width: right - left, height: bottom - top, zIndex: 1 }}
      viewBox={`${String(left)} ${String(top)} ${String(right - left)} ${String(bottom - top)}`}
    >
      <defs>
        <marker id="sketch-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M0,0 L10,5 L0,10 z" fill="currentColor" />
        </marker>
      </defs>
      {arrows.map(arrow => (
        <path
          key={arrow.id}
          d={arrow.path}
          fill="none"
          stroke="currentColor"
          strokeWidth={2 / zoom}
          markerEnd="url(#sketch-arrow)"
        />
      ))}
    </svg>
  );
};

export default LinkArrows;
