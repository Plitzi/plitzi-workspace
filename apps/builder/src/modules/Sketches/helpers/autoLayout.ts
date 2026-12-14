import { childrenOf, placeNodes } from '@plitzi/sdk-shared/sketch';

import type { SketchArrangement, SketchNode, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

/** An arrangement applied once: what lays out a layer's members, never kept on it. */
export type AutoLayout = Exclude<SketchArrangement, { mode: 'free' }>;

/** Each member of a layer where `placed` has it, in the layer's own coordinates: what it is written as, free. */
const membersAt = (page: SketchPage, layerId: string, placed: ReturnType<typeof placeNodes>): SketchOperation[] => {
  const origin = placed[layerId];

  return childrenOf(page, layerId)
    .filter(member => !member.hidden)
    .map(member => {
      const at = placed[member.id];

      return {
        op: 'update',
        pageId: page.id,
        id: member.id,
        box: {
          x: Math.round(at.x - origin.x),
          y: Math.round(at.y - origin.y),
          width: Math.round(at.width),
          height: Math.round(at.height)
        }
      };
    });
};

/**
 * A layer laid out once — its members in a column, a row or a grid, `gap` apart inside `padding` — and left free:
 * each then keeps its own place, and moving one moves nothing else. The layer grows to hold them as laid out.
 */
export const autoLayout = (page: SketchPage, layerId: string, how: AutoLayout): SketchOperation[] => {
  const layer = Object.hasOwn(page.nodes, layerId) ? page.nodes[layerId] : undefined;
  if (layer?.type !== 'layer') {
    return [];
  }

  const arranged: SketchNode = { ...layer, arrangement: how };
  const laid = { ...page, nodes: { ...page.nodes, [layerId]: arranged } };
  const placed = placeNodes(laid);
  const moves = membersAt(laid, layerId, placed);
  const origin = placed[layerId];
  const members = childrenOf(page, layerId).filter(member => !member.hidden);
  const right = Math.max(0, ...members.map(member => placed[member.id].x + placed[member.id].width - origin.x));
  const bottom = Math.max(0, ...members.map(member => placed[member.id].y + placed[member.id].height - origin.y));
  const fits = {
    width: Math.round(Math.max(layer.box.width, right + how.padding)),
    height: Math.round(Math.max(1, bottom + how.padding))
  };

  return [
    ...(layer.arrangement.mode === 'free'
      ? []
      : [{ op: 'update' as const, pageId: page.id, id: layerId, arrangement: { mode: 'free' as const } }]),
    ...moves,
    ...(fits.width !== layer.box.width || fits.height !== layer.box.height
      ? [{ op: 'update' as const, pageId: page.id, id: layerId, box: fits }]
      : [])
  ];
};

/**
 * A column, row or grid made free with each member left exactly where it is drawn: what a hand does to it, so nothing
 * it holds moves without being asked to.
 */
export const freeLayer = (page: SketchPage, layerId: string): SketchOperation[] => {
  const layer = Object.hasOwn(page.nodes, layerId) ? page.nodes[layerId] : undefined;
  if (layer?.type !== 'layer' || layer.arrangement.mode === 'free') {
    return [];
  }

  return [
    { op: 'update', pageId: page.id, id: layerId, arrangement: { mode: 'free' } },
    ...membersAt(page, layerId, placeNodes(page))
  ];
};
