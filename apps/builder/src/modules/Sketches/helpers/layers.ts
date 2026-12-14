import { childrenOf } from '@plitzi/sdk-shared/sketch';

import type { SketchNode, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

/** What a layer or an object is called in a list: its name, else its kind and its words. */
export const layerLabelOf = (node: SketchNode): string => {
  if (node.name) {
    return node.name;
  }

  if (node.type === 'layer') {
    return 'Layer';
  }

  const words = (node.kind === 'image' ? node.alt : node.text)?.trim();

  return words ? `${node.kind} “${words.slice(0, 40)}”` : node.kind;
};

/** Where a row of the layers tree is let go against another: above it, below it, or into it. */
export type TreeDrop = 'top' | 'bottom' | 'inside';

/**
 * A row of the layers tree dragged onto another, as the steps that write it: into a layer, or beside a layer or an
 * object — into what holds that one — at that place in the tree, which lists the top of each layer first. Drawn where it
 * was: only what holds it and its order change. Nothing for what cannot hold it (an object, itself or its own layers).
 */
export const treeMove = (page: SketchPage, id: string, toId: string, drop: TreeDrop): SketchOperation[] => {
  const node = Object.hasOwn(page.nodes, id) ? page.nodes[id] : undefined;
  const to = toId === page.id ? undefined : Object.hasOwn(page.nodes, toId) ? page.nodes[toId] : undefined;
  if (!node || id === toId || (toId !== page.id && !to)) {
    return [];
  }

  const parentId = drop === 'inside' || toId === page.id ? toId : (to?.parentId ?? page.id);
  const holder = parentId === page.id ? undefined : page.nodes[parentId];
  if (parentId !== page.id && holder?.type !== 'layer') {
    return [];
  }

  // Never into itself or a layer it holds.
  let up: string | undefined = parentId;
  while (up !== undefined && up !== page.id) {
    if (up === id) {
      return [];
    }

    up = Object.hasOwn(page.nodes, up) ? page.nodes[up].parentId : undefined;
  }

  // Its siblings there as the tree lists them, the top first, without it.
  const others = [...childrenOf(page, parentId)].reverse().filter(sibling => sibling.id !== id);
  const at = drop === 'inside' || toId === page.id ? 0 : others.findIndex(sibling => sibling.id === toId);
  const place = drop === 'bottom' ? at + 1 : at;
  const moved = parentId !== node.parentId;
  // Moved into what holds it, it is put on top of the rest; kept, it is where the tree lists it now.
  const from = moved ? 0 : [...childrenOf(page, parentId)].reverse().findIndex(sibling => sibling.id === id);
  const steps = place - from;

  return [
    ...(moved ? [{ op: 'reparent' as const, pageId: page.id, id, parentId }] : []),
    ...Array.from({ length: Math.abs(steps) }, (): SketchOperation => ({
      op: 'order',
      pageId: page.id,
      id,
      to: steps > 0 ? 'backward' : 'forward'
    }))
  ];
};

/** A row of the layers tree, as the builder's own tree takes one. */
export type LayerTreeItem = { id: string; label: string; hint?: string; icon: string; items?: LayerTreeItem[] };

/**
 * A page as the layers tree shows it, like the builder's Layers: the page, then each layer with what it holds, the top
 * of each first — each by its name (what its kind and words are when it has none), its kind beside a name.
 */
export const layerTreeOf = (page: SketchPage, iconOf: (node: SketchNode) => string): LayerTreeItem => {
  const seen = new Set<string>();
  const itemsOf = (parentId: string): LayerTreeItem[] =>
    [...childrenOf(page, parentId)].reverse().flatMap(node => {
      if (seen.has(node.id)) {
        return [];
      }

      seen.add(node.id);
      const kind = node.type === 'layer' ? 'layer' : node.kind;

      return [
        {
          id: node.id,
          label: layerLabelOf(node),
          ...(node.name ? { hint: kind } : {}),
          icon: iconOf(node),
          ...(node.type === 'layer' ? { items: itemsOf(node.id) } : {})
        }
      ];
    });

  return {
    id: page.id,
    label: page.title,
    hint: page.source.kind === 'loose' ? 'loose' : 'page',
    icon: page.source.kind === 'loose' ? 'fa-regular fa-object-ungroup' : 'fa-regular fa-file',
    items: itemsOf(page.id)
  };
};
