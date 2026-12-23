import type { DropPosition } from '@plitzi/sdk-shared';

/** How the box an element stands in lays its children out: one beside another, or one under another. */
export type Flow = 'row' | 'column';

export const flowOf = (node: Element): Flow => {
  const view = node.ownerDocument.defaultView;
  const parent = node.parentElement;
  if (!view || !parent) {
    return 'column';
  }

  const { display, flexDirection, gridTemplateColumns } = view.getComputedStyle(parent);
  if (display.includes('flex')) {
    return flexDirection.startsWith('row') ? 'row' : 'column';
  }

  if (display.includes('grid')) {
    return gridTemplateColumns.split(' ').filter(Boolean).length > 1 ? 'row' : 'column';
  }

  return view.getComputedStyle(node).display.startsWith('inline') ? 'row' : 'column';
};

/** How much of a container's edge is beside it rather than in it. */
const EDGE = 0.1;

/**
 * Where what is dragged lands, as the page will lay it out: before or after along its parent's own direction, or inside
 * one that holds others, away from its edges. Read from the pointer alone, the right edge of a text in a column marked
 * "beside", and what was dropped there went under it.
 */
export const dropPositionAt = (
  { x, y }: { x: number; y: number },
  rect: Pick<DOMRect, 'x' | 'y' | 'width' | 'height'>,
  flow: Flow,
  holds: boolean
): DropPosition => {
  const size = flow === 'row' ? rect.width : rect.height;
  const at = size > 0 ? (flow === 'row' ? x - rect.x : y - rect.y) / size : 0;
  const [before, after]: [DropPosition, DropPosition] = flow === 'row' ? ['left', 'right'] : ['top', 'bottom'];
  if (!holds) {
    return at <= 0.5 ? before : after;
  }

  return at < EDGE ? before : at > 1 - EDGE ? after : 'inside';
};
