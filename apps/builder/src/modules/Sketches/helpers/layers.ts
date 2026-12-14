import { childrenOf } from '@plitzi/sdk-shared/sketch';

import type { SketchNode, SketchPage } from '@plitzi/sdk-shared/sketch';

/** A row of the layers panel: a layer or an object, its depth, its place among its siblings. */
export type LayerLine = { node: SketchNode; depth: number; position: number; of: number };

/** A page's layers and objects as the layers panel lists them: the top of each layer first, nested as they are. */
export const layerLinesOf = (page: SketchPage): LayerLine[] => {
  const lines: LayerLine[] = [];
  const seen = new Set<string>();
  const walk = (parentId: string, depth: number) => {
    const children = [...childrenOf(page, parentId)].reverse();
    children.forEach((node, index) => {
      if (seen.has(node.id)) {
        return;
      }

      seen.add(node.id);
      lines.push({ node, depth, position: index + 1, of: children.length });
      if (node.type === 'layer') {
        walk(node.id, depth + 1);
      }
    });
  };
  walk(page.id, 1);

  return lines;
};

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
