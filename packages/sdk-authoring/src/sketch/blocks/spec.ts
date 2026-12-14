import { placeNodes } from '@plitzi/sdk-shared/sketch';

import type {
  SketchAlign,
  SketchLook,
  SketchNode,
  SketchObjectKind,
  SketchOperation,
  SketchShape
} from '@plitzi/sdk-shared/sketch';

/** An object of a block: its kind, its size, its words and look — placed by the layer it is in. */
export type BlockObject = {
  type: 'object';
  kind: SketchObjectKind;
  name?: string;
  width: number;
  height: number;
  text?: string;
  placeholder?: string;
  alt?: string;
  shape?: SketchShape;
  look?: SketchLook;
};

/** A layer of a block: a column, a row or a grid that places what it holds, sized around it. */
export type BlockLayer = {
  type: 'layer';
  name?: string;
  width: number;
  height: number;
  arrangement:
    | { mode: 'column' | 'row'; gap: number; padding: number; align: SketchAlign }
    | { mode: 'grid'; columns: number; gap: number; padding: number; align: SketchAlign };
  look?: SketchLook;
  children: BlockNode[];
};

export type BlockNode = BlockObject | BlockLayer;

type LayerOptions = { name?: string; gap?: number; padding?: number; align?: SketchAlign; look?: SketchLook };

/** An object of `width` × `height`. */
export const object = (
  kind: SketchObjectKind,
  width: number,
  height: number,
  rest: Omit<BlockObject, 'type' | 'kind' | 'width' | 'height'> = {}
): BlockObject => ({ type: 'object', kind, width, height, ...rest });

/**
 * A column `width` wide around what it holds: as tall as its members, their gaps and its padding — what it holds
 * stretched across it unless `align` says otherwise.
 */
export const column = (width: number, options: LayerOptions, children: BlockNode[]): BlockLayer => {
  const { gap = 16, padding = 0, align = 'stretch' } = options;
  const height =
    padding * 2 + children.reduce((sum, child) => sum + child.height, 0) + gap * Math.max(0, children.length - 1);

  return {
    type: 'layer',
    name: options.name,
    width,
    height,
    arrangement: { mode: 'column', gap, padding, align },
    look: options.look,
    children
  };
};

/** A row around what it holds: as wide as its members and gaps, as tall as the tallest — or `width` when given. */
export const row = (options: LayerOptions & { width?: number }, children: BlockNode[]): BlockLayer => {
  const { gap = 16, padding = 0, align = 'center' } = options;
  const width =
    options.width ??
    padding * 2 + children.reduce((sum, child) => sum + child.width, 0) + gap * Math.max(0, children.length - 1);

  return {
    type: 'layer',
    name: options.name,
    width,
    height: padding * 2 + Math.max(0, ...children.map(child => child.height)),
    arrangement: { mode: 'row', gap, padding, align },
    look: options.look,
    children
  };
};

/** A grid `width` wide of `columns` cells: as tall as its rows of members, their gaps and its padding. */
export const grid = (width: number, columns: number, options: LayerOptions, children: BlockNode[]): BlockLayer => {
  const { gap = 24, padding = 0, align = 'stretch' } = options;
  const rows: number[] = [];
  for (let start = 0; start < children.length; start += columns) {
    rows.push(Math.max(...children.slice(start, start + columns).map(child => child.height)));
  }

  return {
    type: 'layer',
    name: options.name,
    width,
    height: padding * 2 + rows.reduce((sum, each) => sum + each, 0) + gap * Math.max(0, rows.length - 1),
    arrangement: { mode: 'grid', columns, gap, padding, align },
    look: options.look,
    children
  };
};

/**
 * A block as the operations that add it to a page: its top layer at `at` in `parentId` (the page, or a free layer), and
 * each member inside what holds it where its column, row or grid lays it out — then left there, every layer free, so
 * each thing keeps its own place and moving one moves nothing else. Every node named by `newId`.
 */
export const blockOperations = (
  block: BlockLayer,
  target: { pageId: string; parentId?: string; at: { x: number; y: number } },
  newId: (prefix: string) => string
): { operations: SketchOperation[]; id: string } => {
  // Laid out once, as the sketch lays out an arranged layer (`placeNodes`), on a page of its own.
  const ROOT = 'laid-out';
  const nodes: Record<string, SketchNode> = {};
  const written: { id: string; parentId: string; node: BlockNode }[] = [];
  const lay = (node: BlockNode, parentId: string, z: number): string => {
    const id = newId(node.type === 'layer' ? 'layer' : node.kind);
    const box = { x: 0, y: 0, width: node.width, height: node.height, rotation: 0 };
    nodes[id] =
      node.type === 'layer'
        ? { id, parentId, type: 'layer', arrangement: node.arrangement, box, z, version: 1, look: {} }
        : { id, parentId, type: 'object', kind: node.kind, box, z, version: 1, look: {} };
    written.push({ id, parentId, node });
    if (node.type === 'layer') {
      node.children.forEach((child, index) => lay(child, id, index + 1));
    }

    return id;
  };
  const id = lay(block, ROOT, 1);
  const placed = placeNodes({ id: ROOT, nodes, width: block.width, height: block.height });

  const operations = written.map(({ id: nodeId, parentId, node }): SketchOperation => {
    const at = placed[nodeId];
    const origin = parentId === ROOT ? { x: -target.at.x, y: -target.at.y } : placed[parentId];
    const box = {
      x: Math.round(at.x - origin.x),
      y: Math.round(at.y - origin.y),
      width: Math.round(at.width),
      height: Math.round(at.height)
    };
    const holder = parentId === ROOT ? target.parentId : parentId;
    if (node.type === 'layer') {
      return {
        op: 'add',
        pageId: target.pageId,
        node: {
          type: 'layer',
          id: nodeId,
          ...(holder === undefined ? {} : { parentId: holder }),
          ...(node.name === undefined ? {} : { name: node.name }),
          box,
          arrangement: { mode: 'free' },
          look: node.look ?? {}
        }
      };
    }

    const { type: _type, kind, width: _width, height: _height, look, ...fields } = node;

    return {
      op: 'add',
      pageId: target.pageId,
      node: {
        type: 'object',
        kind,
        id: nodeId,
        ...(holder === undefined ? {} : { parentId: holder }),
        box,
        look: look ?? {},
        ...fields
      }
    };
  });

  return { operations, id };
};
