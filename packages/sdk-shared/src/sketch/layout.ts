import { childrenOf } from './tree';

import type { SketchArrangement, SketchBox, SketchNode, SketchPage } from './types';

/** Where a node is drawn on its page: its box in the page's coordinates, an arranged layer's members placed by it. */
export type PlacedBox = SketchBox;

type Frame = { x: number; y: number; width: number; height: number };

/** Where each member of an arranged layer goes, in the layer's coordinates. A free layer keeps every member's box. */
const arrange = (
  arrangement: SketchArrangement,
  layer: Frame,
  members: readonly SketchNode[]
): Record<string, SketchBox> => {
  const placed: Record<string, SketchBox> = {};
  if (arrangement.mode === 'free') {
    for (const member of members) {
      placed[member.id] = member.box;
    }

    return placed;
  }

  const { gap, padding, align } = arrangement;
  const inner = { width: Math.max(0, layer.width - padding * 2), height: Math.max(0, layer.height - padding * 2) };
  const across = (own: number, room: number): { at: number; size: number } => {
    switch (align) {
      case 'stretch':
        return { at: 0, size: room };
      case 'center':
        return { at: (room - own) / 2, size: own };
      case 'end':
        return { at: room - own, size: own };
      case 'start':
        return { at: 0, size: own };
    }
  };

  if (arrangement.mode === 'grid') {
    const columns = Math.max(1, Math.floor(arrangement.columns));
    const cell = (inner.width - gap * (columns - 1)) / columns;
    let y = padding;
    for (let start = 0; start < members.length; start += columns) {
      const row = members.slice(start, start + columns);
      const height = Math.max(...row.map(member => member.box.height));
      row.forEach((member, index) => {
        const { at, size } = across(member.box.width, cell);
        placed[member.id] = {
          ...member.box,
          x: padding + index * (cell + gap) + at,
          y,
          width: size,
          height: align === 'stretch' ? height : member.box.height
        };
      });
      y += height + gap;
    }

    return placed;
  }

  let along = padding;
  for (const member of members) {
    if (arrangement.mode === 'column') {
      const { at, size } = across(member.box.width, inner.width);
      placed[member.id] = { ...member.box, x: padding + at, y: along, width: size };
      along += member.box.height + gap;
    } else {
      const { at, size } = across(member.box.height, inner.height);
      placed[member.id] = { ...member.box, x: along, y: padding + at, height: size };
      along += member.box.width + gap;
    }
  }

  return placed;
};

/**
 * Every layer's and object's box on its page, in the page's coordinates: a free layer's members where they were put,
 * an arranged layer's where it places them, each moved with the layers it is in. A layer's turn is drawn around its
 * middle and is not composed into its members' boxes here.
 */
export const placeNodes = (page: Pick<SketchPage, 'id' | 'nodes' | 'width' | 'height'>): Record<string, PlacedBox> => {
  const placed: Record<string, PlacedBox> = {};
  const seen = new Set<string>();
  const walk = (parentId: string, origin: Frame, arrangement: SketchArrangement) => {
    const members = childrenOf(page, parentId).filter(member => !seen.has(member.id));
    const boxes = arrange(arrangement, origin, members);
    for (const member of members) {
      seen.add(member.id);
      const box = boxes[member.id];
      const absolute = { ...box, x: origin.x + box.x, y: origin.y + box.y };
      placed[member.id] = absolute;
      if (member.type === 'layer') {
        walk(member.id, absolute, member.arrangement);
      }
    }
  };
  walk(page.id, { x: 0, y: 0, width: page.width, height: page.height }, { mode: 'free' });

  return placed;
};

/** What a page takes of the sketch: itself, and for a part of a space's page the rest of that page drawn around it. */
export const pageFootprint = (
  page: Pick<SketchPage, 'x' | 'y' | 'width' | 'height' | 'source'>
): { x: number; y: number; width: number; height: number } => {
  if (page.source.kind !== 'space-part') {
    return { x: page.x, y: page.y, width: page.width, height: page.height };
  }

  const around = { x: page.x - page.source.x, y: page.y - page.source.y };
  const right = Math.max(page.x + page.width, around.x + page.source.pageWidth);
  const bottom = Math.max(page.y + page.height, around.y + page.source.pageHeight);

  return {
    x: Math.min(page.x, around.x),
    y: Math.min(page.y, around.y),
    width: right - Math.min(page.x, around.x),
    height: bottom - Math.min(page.y, around.y)
  };
};
