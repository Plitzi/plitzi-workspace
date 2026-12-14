import { childrenOf } from '@plitzi/sdk-shared/sketch';

/** How many steps from where it was asked a clear spot is looked for, each way. */
const REACH = 6;

/** How near something else a clear spot may come. */
const MARGIN = 16;

type Rect = { x: number; y: number; width: number; height: number };

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width + MARGIN &&
  b.x < a.x + a.width + MARGIN &&
  a.y < b.y + b.height + MARGIN &&
  b.y < a.y + a.height + MARGIN;

/**
 * Where something new lands — after Pizarra's `placing.ts`: where it was asked, or the nearest clear spot a few steps
 * from there (around, ring by ring) that keeps it on the page; where it was asked when none is clear. What a person
 * adds lands where they look, over what is there only when there is no room.
 */
export const clearSpot = (
  page: { id: string; width: number; height: number; nodes: Parameters<typeof childrenOf>[0]['nodes'] },
  size: { width: number; height: number },
  at: { x: number; y: number }
): { x: number; y: number } => {
  const taken = childrenOf(page, page.id).map(node => node.box);
  const fits = (spot: Rect) =>
    spot.x >= 0 && spot.y >= 0 && spot.x + spot.width <= page.width && spot.y + spot.height <= page.height;
  const free = (spot: Rect) => fits(spot) && !taken.some(box => overlaps(spot, box));
  const step = { x: size.width + MARGIN, y: size.height + MARGIN };
  const asked = { ...size, ...at };
  if (free(asked)) {
    return at;
  }

  for (let ring = 1; ring <= REACH; ring += 1) {
    for (let dy = -ring; dy <= ring; dy += 1) {
      for (let dx = -ring; dx <= ring; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) {
          continue;
        }

        const spot = { ...size, x: at.x + dx * step.x, y: at.y + dy * step.y };
        if (free(spot)) {
          return { x: spot.x, y: spot.y };
        }
      }
    }
  }

  return at;
};
