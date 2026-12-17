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
    // As many columns as it says, or fewer where its members would be narrower than the narrowest of them was drawn:
    // a grid of three cards is one column on a phone, and three again on a desktop.
    const narrowest = Math.min(...members.map(member => member.box.width));
    const cellOf = (count: number) => (inner.width - gap * (count - 1)) / count;
    let columns = Math.max(1, Math.floor(arrangement.columns));
    while (columns > 1 && cellOf(columns) < narrowest) {
      columns -= 1;
    }

    const cell = cellOf(columns);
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

  if (arrangement.mode === 'column') {
    let along = padding;
    for (const member of members) {
      const { at, size } = across(member.box.width, inner.width);
      placed[member.id] = { ...member.box, x: padding + at, y: along, width: size };
      along += member.box.height + gap;
    }

    return placed;
  }

  // A row goes on to a next line where its members no longer fit the layer's width, as a wrapping row does: in one line
  // they are aligned across the layer's height, as drawn; in several, across each line's.
  const lines: SketchNode[][] = [];
  let used = 0;
  for (const member of members) {
    const line = lines.at(-1);
    // Half a pixel of room: members laid edge to edge by arithmetic stay on one line.
    if (line && used + gap + member.box.width > inner.width + 0.5) {
      lines.push([member]);
      used = member.box.width;
    } else if (line) {
      line.push(member);
      used += gap + member.box.width;
    } else {
      lines.push([member]);
      used = member.box.width;
    }
  }

  let top = padding;
  for (const line of lines) {
    const height = lines.length === 1 ? inner.height : Math.max(...line.map(member => member.box.height));
    let along = padding;
    for (const member of line) {
      const { at, size } = across(member.box.height, height);
      placed[member.id] = { ...member.box, x: along, y: top + at, height: size };
      along += member.box.width + gap;
    }

    top += height + gap;
  }

  return placed;
};

/**
 * How tall an arranged layer's members need it to be at `width`: its last line's bottom and its padding — more than it
 * was drawn at where a row went on to a next line or a grid to fewer columns. None for a free layer.
 */
export const arrangedHeight = (
  page: Pick<SketchPage, 'id' | 'nodes'>,
  layer: { id: string; arrangement: SketchArrangement },
  width: number
): number | undefined => {
  const { arrangement } = layer;
  if (arrangement.mode === 'free') {
    return undefined;
  }

  const members = childrenOf(page, layer.id);
  if (members.length === 0) {
    return undefined;
  }

  const boxes = Object.values(arrange(arrangement, { x: 0, y: 0, width, height: 0 }, members));

  return Math.max(...boxes.map(box => box.y + box.height)) + arrangement.padding;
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
