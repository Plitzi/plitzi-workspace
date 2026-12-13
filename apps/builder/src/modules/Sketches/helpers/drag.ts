import { SNAP_DISTANCE, boundsOfBoxes, snapMove, snapResize, stopsOf } from './snapping';

import type { Box, Edges, Guide, Stops } from './snapping';
import type { SketchBox, SketchPage } from '../model';

/** A drag begun on a page: what it moves, from where, and what it may line up with. */
export type DragSession = {
  kind: 'move' | 'resize';
  /** Where the pointer went down, on screen. */
  startX: number;
  startY: number;
  /** The zoom the drag runs at: a screen pixel is `1 / zoom` page pixels. */
  zoom: number;
  /** Each moved object's box as the drag began. */
  origin: Record<string, SketchBox>;
  /** The resize's handle: which sides it pulls. */
  edges: Edges;
  stops: Stops;
};

/** A drag over the selected objects of a page: everything else on it, and the page itself, are what they line up with. */
export const startDrag = (
  page: SketchPage,
  objectIds: readonly string[],
  pointer: { x: number; y: number },
  zoom: number,
  kind: DragSession['kind'],
  edges: Edges = {}
): DragSession => {
  const moving = new Set(objectIds);
  const origin = Object.fromEntries(
    page.objects
      .filter(object => moving.has(object.id))
      .map(({ id, x, y, width, height, rotation }) => [id, { x, y, width, height, rotation }])
  );
  const still = page.objects.filter(object => !moving.has(object.id));

  return {
    kind,
    startX: pointer.x,
    startY: pointer.y,
    zoom,
    origin,
    edges,
    stops: stopsOf(still, { x: 0, y: 0, width: page.width, height: page.height })
  };
};

export type DragResult = { boxes: Record<string, SketchBox>; guides: Guide[] };

const rounded = (box: Box): Box => ({
  x: Math.round(box.x),
  y: Math.round(box.y),
  width: Math.round(box.width),
  height: Math.round(box.height)
});

/**
 * Where the drag puts what it moves with the pointer at `pointer`: moved together by the snapped shift of their
 * bounds, or the one object resized by its handle. `free` (⌘/Ctrl held) lines nothing up.
 */
export const dragTo = (session: DragSession, pointer: { x: number; y: number }, free: boolean): DragResult => {
  const dx = (pointer.x - session.startX) / session.zoom;
  const dy = (pointer.y - session.startY) / session.zoom;
  const reach = free ? 0 : SNAP_DISTANCE / session.zoom;
  const ids = Object.keys(session.origin);

  if (session.kind === 'resize' && ids.length === 1) {
    const [id] = ids;
    const from = session.origin[id];
    const { x: sx, y: sy } = session.edges;
    const pulled: Box = {
      x: sx === 'start' ? from.x + dx : from.x,
      y: sy === 'start' ? from.y + dy : from.y,
      width: sx === 'start' ? from.width - dx : sx === 'end' ? from.width + dx : from.width,
      height: sy === 'start' ? from.height - dy : sy === 'end' ? from.height + dy : from.height
    };
    const { box, guides } = snapResize(pulled, session.edges, session.stops, reach);

    return { boxes: { [id]: { ...rounded(box), rotation: from.rotation } }, guides };
  }

  const bounds = boundsOfBoxes(Object.values(session.origin));
  const moved = { ...bounds, x: bounds.x + dx, y: bounds.y + dy };
  const { box, guides } = snapMove(moved, session.stops, reach);
  const shiftX = Math.round(box.x - bounds.x);
  const shiftY = Math.round(box.y - bounds.y);
  const boxes = Object.fromEntries(
    Object.entries(session.origin).map(([id, from]) => [id, { ...from, x: from.x + shiftX, y: from.y + shiftY }])
  );

  return { boxes, guides };
};
