import type { SketchAction } from './keys';

/** The right click's menu, in groups a line apart: what is copied, its look, its layer, its order, the rest. */
export const CONTEXT_MENU_GROUPS: readonly (readonly SketchAction[])[] = [
  ['copy', 'paste', 'duplicate'],
  ['copy-style', 'paste-style'],
  ['group', 'ungroup'],
  ['front', 'back'],
  ['all', 'delete']
];

/** Where a menu opens at a point: kept inside the window, `size` its width and height. */
export const menuSpot = (
  at: { x: number; y: number },
  size: { width: number; height: number },
  room: { width: number; height: number }
): { left: number; top: number } => ({
  left: Math.max(4, Math.min(at.x, room.width - size.width - 4)),
  top: Math.max(4, Math.min(at.y, room.height - size.height - 4))
});
