import { placeNodes } from '@plitzi/sdk-shared/sketch';

import { SNAP_DISTANCE, boundsOfBoxes, snapMove, snapResize, stopsOf } from './snapping';

import type { Box, Edges, Guide, Stops } from './snapping';
import type { SketchBox, SketchPage } from '@plitzi/sdk-shared/sketch';

/** A drag begun on a page: what it moves, from where, and what it may line up with — all in the page's coordinates. */
export type DragSession = {
  kind: 'move' | 'resize';
  /** Where the pointer went down, on screen. */
  startX: number;
  startY: number;
  /** The zoom the drag runs at: a screen pixel is `1 / zoom` page pixels. */
  zoom: number;
  /** Each moved node's own box as the drag began, in what holds it. */
  origin: Record<string, SketchBox>;
  /** Each moved node's box as drawn on the page as the drag began. */
  placed: Record<string, SketchBox>;
  edges: Edges;
  stops: Stops;
};

/** Whether a node may be moved by hand: one a column, row or grid places cannot, nor a locked one. */
export const isMovable = (page: SketchPage, nodeId: string): boolean => {
  const node = Object.hasOwn(page.nodes, nodeId) ? page.nodes[nodeId] : undefined;
  if (!node || node.locked) {
    return false;
  }

  const parent = node.parentId === page.id ? undefined : page.nodes[node.parentId];

  return parent === undefined || parent.type !== 'layer' || parent.arrangement.mode === 'free';
};

/** A drag over the selected nodes of a page: everything else drawn on it, and the page itself, are what they line up with. */
export const startDrag = (
  page: SketchPage,
  nodeIds: readonly string[],
  pointer: { x: number; y: number },
  zoom: number,
  kind: DragSession['kind'],
  edges: Edges = {}
): DragSession => {
  const moving = new Set(nodeIds.filter(id => isMovable(page, id)));
  const drawn = placeNodes(page);
  // What a moved layer holds moves with it: it is no stop to line up with.
  const inside = (id: string): boolean => {
    let parentId = Object.hasOwn(page.nodes, id) ? page.nodes[id].parentId : page.id;
    while (parentId !== page.id && Object.hasOwn(page.nodes, parentId)) {
      if (moving.has(parentId)) {
        return true;
      }

      parentId = page.nodes[parentId].parentId;
    }

    return false;
  };
  const still = Object.keys(drawn)
    .filter(id => !moving.has(id) && !inside(id) && !page.nodes[id].hidden)
    .map(id => drawn[id]);

  return {
    kind,
    startX: pointer.x,
    startY: pointer.y,
    zoom,
    origin: Object.fromEntries([...moving].map(id => [id, page.nodes[id].box])),
    placed: Object.fromEntries([...moving].map(id => [id, drawn[id]])),
    edges,
    stops: stopsOf(still, { x: 0, y: 0, width: page.width, height: page.height })
  };
};

export type DragResult = {
  /** Each moved node's own box, in what holds it: what is written. */
  boxes: Record<string, SketchBox>;
  /** Each moved node's box as drawn on the page: what the handles and the drawn elements follow. */
  drawn: Record<string, SketchBox>;
  guides: Guide[];
};

const rounded = (box: Box): Box => ({
  x: Math.round(box.x),
  y: Math.round(box.y),
  width: Math.round(box.width),
  height: Math.round(box.height)
});

/**
 * Where the drag puts what it moves with the pointer at `pointer`: moved together by the snapped shift of their
 * bounds, or the one node resized by its handle. `free` (⌘/Ctrl held) lines nothing up.
 */
export const dragTo = (session: DragSession, pointer: { x: number; y: number }, free: boolean): DragResult => {
  const dx = (pointer.x - session.startX) / session.zoom;
  const dy = (pointer.y - session.startY) / session.zoom;
  const reach = free ? 0 : SNAP_DISTANCE / session.zoom;
  const ids = Object.keys(session.origin);
  if (ids.length === 0) {
    return { boxes: {}, drawn: {}, guides: [] };
  }

  if (session.kind === 'resize' && ids.length === 1) {
    const [id] = ids;
    const from = session.placed[id];
    const own = session.origin[id];
    const { x: sx, y: sy } = session.edges;
    const pulled: Box = {
      x: sx === 'start' ? from.x + dx : from.x,
      y: sy === 'start' ? from.y + dy : from.y,
      width: sx === 'start' ? from.width - dx : sx === 'end' ? from.width + dx : from.width,
      height: sy === 'start' ? from.height - dy : sy === 'end' ? from.height + dy : from.height
    };
    const { box, guides } = snapResize(pulled, session.edges, session.stops, reach);
    const drawn = { ...rounded(box), rotation: from.rotation };
    // What holds it is where it was: the shift on the page is the shift in it.
    const boxes = {
      [id]: { ...drawn, x: own.x + (drawn.x - from.x), y: own.y + (drawn.y - from.y), rotation: own.rotation }
    };

    return { boxes, drawn: { [id]: drawn }, guides };
  }

  const bounds = boundsOfBoxes(ids.map(id => session.placed[id]));
  const moved = { ...bounds, x: bounds.x + dx, y: bounds.y + dy };
  const { box, guides } = snapMove(moved, session.stops, reach);
  const shiftX = Math.round(box.x - bounds.x);
  const shiftY = Math.round(box.y - bounds.y);
  const shifted = (from: SketchBox) => ({ ...from, x: from.x + shiftX, y: from.y + shiftY });

  return {
    boxes: Object.fromEntries(ids.map(id => [id, shifted(session.origin[id])])),
    drawn: Object.fromEntries(ids.map(id => [id, shifted(session.placed[id])])),
    guides
  };
};
