import type { Edges } from './snapping';

/** A resize handle: the sides it pulls, where it sits on the box (0 its start, 1 its end), and its cursor. */
export type HandleSpot = { id: string; edges: Edges; fx: number; fy: number; cursor: string };

export const HANDLE_SPOTS: readonly HandleSpot[] = [
  { id: 'nw', edges: { x: 'start', y: 'start' }, fx: 0, fy: 0, cursor: 'nwse-resize' },
  { id: 'n', edges: { y: 'start' }, fx: 0.5, fy: 0, cursor: 'ns-resize' },
  { id: 'ne', edges: { x: 'end', y: 'start' }, fx: 1, fy: 0, cursor: 'nesw-resize' },
  { id: 'e', edges: { x: 'end' }, fx: 1, fy: 0.5, cursor: 'ew-resize' },
  { id: 'se', edges: { x: 'end', y: 'end' }, fx: 1, fy: 1, cursor: 'nwse-resize' },
  { id: 's', edges: { y: 'end' }, fx: 0.5, fy: 1, cursor: 'ns-resize' },
  { id: 'sw', edges: { x: 'start', y: 'end' }, fx: 0, fy: 1, cursor: 'nesw-resize' },
  { id: 'w', edges: { x: 'start' }, fx: 0, fy: 0.5, cursor: 'ew-resize' }
];
