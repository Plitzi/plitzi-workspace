import { anchorOf } from '@plitzi/sdk-shared/sketch';

import type { SketchAnchor, SketchAnchorSide, SketchNode, SketchPage } from '@plitzi/sdk-shared/sketch';

/** Each anchor in words, per axis: as the inspector offers it. */
export const ANCHOR_SAID: Record<'x' | 'y', Record<SketchAnchorSide, string>> = {
  x: { start: 'Left', end: 'Right', both: 'Stretch', center: 'Center', scale: 'Scale' },
  y: { start: 'Top', end: 'Bottom', both: 'Stretch', center: 'Middle', scale: 'Scale' }
};

/**
 * The size of what holds a node and follows it when resized — its page, or a free layer — or nothing when an arranged
 * layer places it.
 */
export const holderSizeOf = (page: SketchPage, node: SketchNode): { width: number; height: number } | undefined => {
  if (node.parentId === page.id) {
    return { width: page.width, height: page.height };
  }

  const holder = Object.hasOwn(page.nodes, node.parentId) ? page.nodes[node.parentId] : undefined;

  return holder?.type === 'layer' && holder.arrangement.mode === 'free' ? holder.box : undefined;
};

/** The choices of one axis: where it is read off as, first, then every anchor said. */
export const anchorChoicesOf = (
  axis: 'x' | 'y',
  node: SketchNode,
  holder: { width: number; height: number }
): { value: string; label: string }[] => {
  const read = anchorOf(node.box, holder)[axis];

  return [
    { value: '', label: `As placed (${ANCHOR_SAID[axis][read]})` },
    ...Object.entries(ANCHOR_SAID[axis]).map(([value, label]) => ({ value, label }))
  ];
};

/** A node's anchor with one axis said — or left to be read off where it is, with `''` — and nothing when none is said. */
export const anchorWith = (said: SketchAnchor | undefined, axis: 'x' | 'y', value: string): SketchAnchor | null => {
  const { [axis]: _dropped, ...rest } = said ?? {};
  const next: SketchAnchor = value === '' ? rest : { ...rest, [axis]: value };

  return Object.keys(next).length === 0 ? null : next;
};
