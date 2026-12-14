/**
 * Where a dragged or resized box stops beside what stays still — after Pizarra's board (its `snapping.ts`), written for
 * a sketch's page: its edges and middle line up with another object's or the page's, or keep a standard distance from a
 * neighbour. Pure: the stops are gathered once as a drag starts, and every move only asks for the nearest.
 */

export type Box = { x: number; y: number; width: number; height: number };

type Axis = 'x' | 'y';

/** A line drawn while dragging, where things line up: across `from`–`to` on the other axis, at `at` on this one. */
export type Guide = { axis: Axis; at: number; from: number; to: number };

/** How close, in pixels on screen, an edge comes before it snaps: near enough to feel, far enough to escape. */
export const SNAP_DISTANCE = 6;

/** The distances something stops at beside what it is brought next to, in page pixels: room to breathe, all but touching. */
export const GAPS = [24, 8] as const;

/** Where something lines up along one axis, and the span it covers across it (for the guide's length). */
type Stop = { at: number; from: number; to: number; middle?: true };

export type Stops = { x: Stop[]; y: Stop[] };

/** The box around several: what a group of selected objects moves as. */
export const boundsOfBoxes = (boxes: readonly Box[]): Box => {
  const left = Math.min(...boxes.map(box => box.x));
  const top = Math.min(...boxes.map(box => box.y));
  const right = Math.max(...boxes.map(box => box.x + box.width));
  const bottom = Math.max(...boxes.map(box => box.y + box.height));

  return { x: left, y: top, width: right - left, height: bottom - top };
};

const startOf = (box: Box, axis: Axis): number => (axis === 'x' ? box.x : box.y);
const sizeOf = (box: Box, axis: Axis): number => (axis === 'x' ? box.width : box.height);
const across = (box: Box, axis: Axis): { from: number; to: number } =>
  axis === 'x' ? { from: box.y, to: box.y + box.height } : { from: box.x, to: box.x + box.width };

/** A box's stops along an axis — its start, its middle, its end — and, past each side, the standard gaps. */
const stopsOfBox = (box: Box, axis: Axis, withGaps: boolean): Stop[] => {
  const start = startOf(box, axis);
  const size = sizeOf(box, axis);
  const span = across(box, axis);
  const own = [
    { at: start, ...span },
    { at: start + size / 2, ...span, middle: true as const },
    { at: start + size, ...span }
  ];
  if (!withGaps) {
    return own;
  }

  const gaps = GAPS.flatMap(gap => [start - gap, start + size + gap]).map(at => ({ at, ...span }));

  return [...own, ...gaps];
};

/** What stays still, as the stops a moving box may line up with: the other objects, and the page itself (no gaps). */
export const stopsOf = (still: readonly Box[], page: Box): Stops => ({
  x: [...still.flatMap(box => stopsOfBox(box, 'x', true)), ...stopsOfBox(page, 'x', false)],
  y: [...still.flatMap(box => stopsOfBox(box, 'y', true)), ...stopsOfBox(page, 'y', false)]
});

/** The shortest shift that puts one of `own` on a stop within `reach`, and the stop — none when none is that near. */
const nearest = (
  own: readonly number[],
  stops: readonly Stop[],
  reach: number
): { shift: number; at: number } | undefined => {
  let best: { shift: number; at: number } | undefined;
  for (const value of own) {
    for (const stop of stops) {
      const shift = stop.at - value;
      if (Math.abs(shift) <= reach && (best === undefined || Math.abs(shift) < Math.abs(best.shift))) {
        best = { shift, at: stop.at };
      }
    }
  }

  return best;
};

/** The guide at `at` along `axis`, across every stop there and the box that lines up with it. */
const guideAt = (axis: Axis, at: number, stops: readonly Stop[], box: Box): Guide => {
  const here = stops.filter(stop => Math.abs(stop.at - at) < 0.01);
  const span = across(box, axis);
  const from = Math.min(span.from, ...here.map(stop => stop.from));
  const to = Math.max(span.to, ...here.map(stop => stop.to));

  return { axis, at, from, to };
};

export type Snapped = { box: Box; guides: Guide[] };

/**
 * Where a box being moved stops: each axis shifted by the least that lines its start, middle or end up with a stop
 * within `reach` (page pixels — the screen's `SNAP_DISTANCE` over the zoom), and the guides that show it. Free otherwise.
 */
export const snapMove = (box: Box, stops: Stops, reach: number): Snapped => {
  const guides: Guide[] = [];
  let { x, y } = box;
  for (const axis of ['x', 'y'] as const) {
    const start = startOf(box, axis);
    const size = sizeOf(box, axis);
    // Centred first, as design tools do: a middle within reach of another's middle (or the page's) wins over an edge
    // or a standard gap nearer — down a page, things stacked above and below always offer one.
    const found =
      nearest(
        [start + size / 2],
        stops[axis].filter(stop => stop.middle),
        reach
      ) ?? nearest([start, start + size / 2, start + size], stops[axis], reach);
    if (!found) {
      continue;
    }

    if (axis === 'x') {
      x += found.shift;
    } else {
      y += found.shift;
    }
  }

  const snapped = { ...box, x, y };
  for (const axis of ['x', 'y'] as const) {
    const start = startOf(snapped, axis);
    const size = sizeOf(snapped, axis);
    for (const at of [start, start + size / 2, start + size]) {
      if (stops[axis].some(stop => Math.abs(stop.at - at) < 0.01)) {
        guides.push(guideAt(axis, at, stops[axis], snapped));
      }
    }
  }

  return { box: snapped, guides };
};

/** Which sides a resize moves: its handle's, one per axis at most. */
export type Edges = { x?: 'start' | 'end'; y?: 'start' | 'end' };

/** The smallest a box is resized to, in page pixels. */
export const MIN_SIZE = 8;

/**
 * Where a box being resized stops: each moving side snapped to a stop within `reach`, never smaller than `MIN_SIZE`,
 * and the guides that show it.
 */
export const snapResize = (box: Box, edges: Edges, stops: Stops, reach: number): Snapped => {
  let { x, y, width, height } = box;
  const guides: Guide[] = [];
  for (const axis of ['x', 'y'] as const) {
    const side = edges[axis];
    if (!side) {
      continue;
    }

    const start = axis === 'x' ? x : y;
    const size = axis === 'x' ? width : height;
    const edge = side === 'start' ? start : start + size;
    const found = nearest([edge], stops[axis], reach);
    const moved = edge + (found?.shift ?? 0);
    const nextStart = side === 'start' ? Math.min(moved, start + size - MIN_SIZE) : start;
    const nextSize = side === 'start' ? start + size - nextStart : Math.max(MIN_SIZE, moved - start);
    if (axis === 'x') {
      x = nextStart;
      width = nextSize;
    } else {
      y = nextStart;
      height = nextSize;
    }

    if (found) {
      guides.push(guideAt(axis, found.at, stops[axis], { x, y, width, height }));
    }
  }

  return { box: { x, y, width, height }, guides };
};
