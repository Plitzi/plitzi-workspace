import type { SketchLayer, SketchNode, SketchPage } from './types';

/** What a node holds, bottom first: by `z`, then by id so the order never depends on how the record was read. */
export const childrenOf = (page: Pick<SketchPage, 'nodes'>, parentId: string): SketchNode[] =>
  Object.values(page.nodes)
    .filter(node => node.parentId === parentId)
    .sort((a, b) => a.z - b.z || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

/** The layers a node is in, its own first, up to the page (not included). Stops at a loop rather than following it. */
export const ancestorsOf = (page: Pick<SketchPage, 'id' | 'nodes'>, nodeId: string): SketchLayer[] => {
  const found: SketchLayer[] = [];
  const seen = new Set<string>([nodeId]);
  let parentId = Object.hasOwn(page.nodes, nodeId) ? page.nodes[nodeId].parentId : page.id;
  while (parentId !== page.id && Object.hasOwn(page.nodes, parentId) && !seen.has(parentId)) {
    const parent = page.nodes[parentId];
    if (parent.type !== 'layer') {
      break;
    }

    found.push(parent);
    seen.add(parentId);
    parentId = parent.parentId;
  }

  return found;
};

/** Every node inside a layer, at any depth, in reading order. */
export const descendantsOf = (page: Pick<SketchPage, 'nodes'>, layerId: string): SketchNode[] => {
  const found: SketchNode[] = [];
  const seen = new Set<string>([layerId]);
  const walk = (parentId: string) => {
    for (const child of childrenOf(page, parentId)) {
      if (seen.has(child.id)) {
        continue;
      }

      seen.add(child.id);
      found.push(child);
      if (child.type === 'layer') {
        walk(child.id);
      }
    }
  };
  walk(layerId);

  return found;
};

/** The highest `z` among what a node holds: what goes on top of it is one above. */
export const topZ = (page: Pick<SketchPage, 'nodes'>, parentId: string): number =>
  Math.max(0, ...childrenOf(page, parentId).map(node => node.z));
