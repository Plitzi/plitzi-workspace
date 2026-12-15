import type { SketchBox } from '@plitzi/sdk-shared/sketch';

type Box = Pick<SketchBox, 'x' | 'y' | 'width' | 'height'>;

/** A distance drawn from what is selected to its neighbour on one side: along `axis`, `from` to `to`, across at `at`. */
export type SketchDistance = { axis: 'x' | 'y'; from: number; to: number; at: number; value: number };

const overlaps = (a0: number, a1: number, b0: number, b1: number): boolean => a0 < b1 && b0 < a1;

/**
 * How far what is selected is from its neighbours, as a design tool says it with ⌥ held: on each side, the nearest of
 * what sits beside it there (across from it), else the edge of what holds it — in the page's coordinates.
 */
export const distancesOf = (box: Box, others: readonly Box[], holder: Box): SketchDistance[] => {
  const right = box.x + box.width;
  const bottom = box.y + box.height;
  const middleX = box.x + box.width / 2;
  const middleY = box.y + box.height / 2;
  const acrossY = others.filter(other => overlaps(box.y, bottom, other.y, other.y + other.height));
  const acrossX = others.filter(other => overlaps(box.x, right, other.x, other.x + other.width));
  const nearest = (edges: number[], pick: (a: number, b: number) => number, fallback: number) =>
    edges.length === 0 ? fallback : edges.reduce((a, b) => pick(a, b));

  const left = nearest(
    acrossY.map(other => other.x + other.width).filter(edge => edge <= box.x),
    Math.max,
    holder.x
  );
  const rightTo = nearest(
    acrossY.map(other => other.x).filter(edge => edge >= right),
    Math.min,
    holder.x + holder.width
  );
  const top = nearest(
    acrossX.map(other => other.y + other.height).filter(edge => edge <= box.y),
    Math.max,
    holder.y
  );
  const bottomTo = nearest(
    acrossX.map(other => other.y).filter(edge => edge >= bottom),
    Math.min,
    holder.y + holder.height
  );

  return [
    { axis: 'x' as const, from: left, to: box.x, at: middleY },
    { axis: 'x' as const, from: right, to: rightTo, at: middleY },
    { axis: 'y' as const, from: top, to: box.y, at: middleX },
    { axis: 'y' as const, from: bottom, to: bottomTo, at: middleX }
  ]
    .map(distance => ({ ...distance, value: Math.round(distance.to - distance.from) }))
    .filter(distance => distance.value > 0);
};
