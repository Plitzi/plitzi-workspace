import { blockOperations } from '@plitzi/sdk-authoring';
import { SKETCH_BLOCK_ROOT, placeNodes } from '@plitzi/sdk-shared/sketch';

import type { BlockLayer } from '@plitzi/sdk-authoring';
import type { SketchBlock, SketchNode, SketchObjectKind } from '@plitzi/sdk-shared/sketch';

/** A box of a block's preview: what it is, where the layout puts it. */
export type PreviewBox = {
  id: string;
  what: 'layer' | SketchObjectKind;
  x: number;
  y: number;
  width: number;
  height: number;
  /** What it is painted with, as a colour: its fill's token read off the space, or the value picked. */
  fill?: string;
  /** Its words' colour, the same way: what a line of words is drawn in. */
  color?: string;
};

/**
 * A block as its preview draws it: each layer and object where the sketch's own layout puts it (`placeNodes`), so the
 * library shows what lands on the page.
 */
export const blockPreview = (
  block: BlockLayer,
  /** The space's colours by token: a look's paint is read through it. */
  colors: Record<string, string>
): { width: number; height: number; boxes: PreviewBox[] } => {
  const paint = (value: string | undefined) => (value === undefined ? undefined : (colors[value] ?? value));
  let next = 0;
  const { operations } = blockOperations(block, { pageId: 'preview', at: { x: 0, y: 0 } }, prefix => {
    next += 1;

    return `${prefix}-${String(next)}`;
  });
  const nodes: Record<string, SketchNode> = {};
  operations.forEach((operation, z) => {
    if (operation.op !== 'add') {
      return;
    }

    const { node } = operation;
    const id = node.id ?? `node-${String(z)}`;
    const base = {
      id,
      parentId: node.parentId ?? 'preview',
      box: { x: 0, y: 0, width: 1, height: 1, rotation: 0, ...node.box },
      z,
      version: 1,
      look: node.look ?? {}
    };
    nodes[id] =
      node.type === 'layer'
        ? { ...base, type: 'layer', arrangement: node.arrangement ?? { mode: 'free' } }
        : { ...base, type: 'object', kind: node.kind };
  });
  const placed = placeNodes({ id: 'preview', nodes, width: block.width, height: block.height });

  return {
    width: block.width,
    height: block.height,
    boxes: Object.values(nodes).map(node => ({
      id: node.id,
      what: node.type === 'layer' ? 'layer' : node.kind,
      ...placed[node.id],
      fill: paint(node.look.fill),
      color: paint(node.look.color)
    }))
  };
};

/** Blocks drawn one under the other, as a page template stacks them. */
export const stackedPreview = (
  layers: readonly BlockLayer[],
  colors: Record<string, string>
): { width: number; height: number; boxes: PreviewBox[] } => {
  let y = 0;
  const boxes: PreviewBox[] = [];
  for (const [index, layer] of layers.entries()) {
    const preview = blockPreview(layer, colors);
    boxes.push(...preview.boxes.map(box => ({ ...box, id: `${String(index)}:${box.id}`, y: box.y + y })));
    y += preview.height;
  }

  return { width: Math.max(1, ...layers.map(layer => layer.width)), height: y, boxes };
};

/** A kept block drawn small: its layers and objects where the sketch's layout puts them, in the space's colours. */
export const keptPreview = (
  block: Pick<SketchBlock, 'nodes' | 'width' | 'height'>,
  colors: Record<string, string>
): { width: number; height: number; boxes: PreviewBox[] } => {
  const paint = (value: string | undefined) => (value === undefined ? undefined : (colors[value] ?? value));
  const nodes = Object.fromEntries(block.nodes.map(node => [node.id, node]));
  const placed = placeNodes({ id: SKETCH_BLOCK_ROOT, nodes, width: block.width, height: block.height });

  return {
    width: block.width,
    height: block.height,
    boxes: block.nodes.flatMap(node =>
      Object.hasOwn(placed, node.id)
        ? [
            {
              id: node.id,
              what: node.type === 'layer' ? ('layer' as const) : node.kind,
              ...placed[node.id],
              fill: paint(node.look.fill),
              color: paint(node.look.color)
            }
          ]
        : []
    )
  };
};
