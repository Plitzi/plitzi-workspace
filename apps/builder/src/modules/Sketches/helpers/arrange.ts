import { placeNodes } from '@plitzi/sdk-shared/sketch';

import { isMovable } from './drag';

import type { SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

/** How what is selected is lined up: to an edge or a middle of all of it, or spread to equal gaps. */
export type Arrangement = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom' | 'spread-across' | 'spread-down';

export const ARRANGEMENTS: readonly { id: Arrangement; icon: string; label: string }[] = [
  { id: 'left', icon: 'fa-solid fa-align-left', label: 'Align left edges' },
  { id: 'center', icon: 'fa-solid fa-align-center', label: 'Align centres horizontally' },
  { id: 'right', icon: 'fa-solid fa-align-right', label: 'Align right edges' },
  { id: 'top', icon: 'fa-solid fa-arrows-up-to-line', label: 'Align top edges' },
  { id: 'middle', icon: 'fa-solid fa-grip-lines', label: 'Align centres vertically' },
  { id: 'bottom', icon: 'fa-solid fa-arrows-down-to-line', label: 'Align bottom edges' },
  { id: 'spread-across', icon: 'fa-solid fa-left-right', label: 'Space out horizontally' },
  { id: 'spread-down', icon: 'fa-solid fa-up-down', label: 'Space out vertically' }
];

/**
 * Where each selected layer or object goes to be lined up — worked out from its box as it is drawn, the shift written
 * to its own box (a shift on the page is the same shift in what holds it). What a column places, or a lock holds, is
 * left where it is.
 */
export const arrangeOperations = (page: SketchPage, ids: readonly string[], how: Arrangement): SketchOperation[] => {
  const placed = placeNodes(page);
  const moving = ids.filter(id => isMovable(page, id) && Object.hasOwn(placed, id));
  if (moving.length < 2) {
    return [];
  }

  const boxes = moving.map(id => ({ id, box: placed[id] }));
  const left = Math.min(...boxes.map(({ box }) => box.x));
  const right = Math.max(...boxes.map(({ box }) => box.x + box.width));
  const top = Math.min(...boxes.map(({ box }) => box.y));
  const bottom = Math.max(...boxes.map(({ box }) => box.y + box.height));
  const shifts = new Map<string, { dx: number; dy: number }>();

  if (how === 'spread-across' || how === 'spread-down') {
    const across = how === 'spread-across';
    const sorted = [...boxes].sort((a, b) => (across ? a.box.x - b.box.x : a.box.y - b.box.y));
    const total = sorted.reduce((sum, { box }) => sum + (across ? box.width : box.height), 0);
    const gap = ((across ? right - left : bottom - top) - total) / (sorted.length - 1);
    let at = across ? left : top;
    for (const { id, box } of sorted) {
      shifts.set(id, across ? { dx: at - box.x, dy: 0 } : { dx: 0, dy: at - box.y });
      at += (across ? box.width : box.height) + gap;
    }
  } else {
    for (const { id, box } of boxes) {
      const dx =
        how === 'left'
          ? left - box.x
          : how === 'right'
            ? right - box.width - box.x
            : how === 'center'
              ? (left + right) / 2 - box.width / 2 - box.x
              : 0;
      const dy =
        how === 'top'
          ? top - box.y
          : how === 'bottom'
            ? bottom - box.height - box.y
            : how === 'middle'
              ? (top + bottom) / 2 - box.height / 2 - box.y
              : 0;
      shifts.set(id, { dx, dy });
    }
  }

  return [...shifts.entries()].flatMap(([id, { dx, dy }]) => {
    const own = page.nodes[id].box;
    const x = Math.round(own.x + dx);
    const y = Math.round(own.y + dy);

    return x === own.x && y === own.y ? [] : [{ op: 'update' as const, pageId: page.id, id, box: { x, y } }];
  });
};
