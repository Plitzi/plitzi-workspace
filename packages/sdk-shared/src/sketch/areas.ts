/** A rectangle on a sketch or on one of its pages. */
export type SketchArea = { x: number; y: number; width: number; height: number };

/** Whether two rectangles share ground, or come nearer than `margin`; side by side, edge to edge, they share none. */
export const areasOverlap = (a: SketchArea, b: SketchArea, margin = 0): boolean =>
  a.x < b.x + b.width + margin &&
  b.x < a.x + a.width + margin &&
  a.y < b.y + b.height + margin &&
  b.y < a.y + a.height + margin;

/** How much ground two rectangles share, in square pixels. */
export const sharedGround = (a: SketchArea, b: SketchArea): number =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

/** The rectangle around several; none around none. */
export const boundsOf = (areas: readonly SketchArea[]): SketchArea | undefined => {
  if (areas.length === 0) {
    return undefined;
  }

  const left = Math.min(...areas.map(area => area.x));
  const top = Math.min(...areas.map(area => area.y));
  const right = Math.max(...areas.map(area => area.x + area.width));
  const bottom = Math.max(...areas.map(area => area.y + area.height));

  return { x: left, y: top, width: right - left, height: bottom - top };
};
