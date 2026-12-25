import { ancestorsOf, areasOverlap, placeNodes } from '@plitzi/sdk-shared/sketch';

import type { SketchArea, SketchPage } from '@plitzi/sdk-shared/sketch';

/** The rectangle between two points, whichever way it was dragged. */
export const areaBetween = (from: { x: number; y: number }, to: { x: number; y: number }): SketchArea => ({
  x: Math.min(from.x, to.x),
  y: Math.min(from.y, to.y),
  width: Math.abs(to.x - from.x),
  height: Math.abs(to.y - from.y)
});

/**
 * What a rectangle dragged over a page selects, as a design tool's marquee does: the layers and objects it touches
 * that are shown and not locked — the outermost of them, a layer standing for what it holds.
 */
export const marqueeSelection = (page: SketchPage, area: SketchArea): string[] => {
  const placed = placeNodes(page);
  const touched = Object.values(page.nodes).filter(
    node =>
      !node.hidden && node.locked !== true && Object.hasOwn(placed, node.id) && areasOverlap(placed[node.id], area)
  );
  const ids = new Set(touched.map(node => node.id));

  return touched.filter(node => !ancestorsOf(page, node.id).some(layer => ids.has(layer.id))).map(node => node.id);
};
