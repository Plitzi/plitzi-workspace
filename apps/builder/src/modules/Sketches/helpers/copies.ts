import { descendantsOf } from '@plitzi/sdk-shared/sketch';

import { newSketchNodeId } from './ids';

import type { SketchNode, SketchPage } from '@plitzi/sdk-shared/sketch';

/** What gap a copy is put at from what it copies. */
const OFFSET = 24;

/**
 * Copies of layers and objects for a page — each with a name of its own, what a layer holds copied with it — laid
 * `OFFSET` from where they were when they go back on the same page, where they were on another one.
 */
export const copiesOf = (
  nodes: readonly SketchNode[],
  into: SketchPage,
  samePage: boolean
): { nodes: SketchNode[]; ids: string[] } => {
  const ids = new Map<string, string>();
  for (const node of nodes) {
    ids.set(node.id, newSketchNodeId(node.type === 'layer' ? 'layer' : node.kind));
  }

  const roots = nodes.filter(node => !ids.has(node.parentId));
  const copies = nodes.map(node => {
    const isRoot = roots.includes(node);
    const parentId = isRoot
      ? Object.hasOwn(into.nodes, node.parentId)
        ? node.parentId
        : into.id
      : (ids.get(node.parentId) ?? into.id);
    const shift = isRoot && samePage ? OFFSET : 0;

    return {
      ...node,
      id: ids.get(node.id) ?? node.id,
      parentId,
      box: { ...node.box, x: node.box.x + shift, y: node.box.y + shift },
      version: 1
    };
  });

  return { nodes: copies, ids: roots.map(root => ids.get(root.id) ?? root.id) };
};

/** Layers and objects with what each layer holds: what a copy takes. */
export const withInner = (page: SketchPage, ids: readonly string[]): SketchNode[] => {
  const seen = new Set<string>();
  const taken: SketchNode[] = [];
  for (const id of ids) {
    if (!Object.hasOwn(page.nodes, id)) {
      continue;
    }

    const node = page.nodes[id];
    for (const each of [node, ...(node.type === 'layer' ? descendantsOf(page, node.id) : [])]) {
      if (!seen.has(each.id)) {
        seen.add(each.id);
        taken.push(each);
      }
    }
  }

  return taken;
};
