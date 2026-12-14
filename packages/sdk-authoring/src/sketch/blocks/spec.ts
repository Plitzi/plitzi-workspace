import type {
  SketchAlign,
  SketchLook,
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
 * each member inside what holds it, placed there by its column, row or grid. Every node named by `newId`.
 */
export const blockOperations = (
  block: BlockLayer,
  target: { pageId: string; parentId?: string; at: { x: number; y: number } },
  newId: (prefix: string) => string
): { operations: SketchOperation[]; id: string } => {
  const operations: SketchOperation[] = [];
  const add = (node: BlockNode, parentId: string | undefined, at: { x: number; y: number }): string => {
    const id = newId(node.type === 'layer' ? 'layer' : node.kind);
    const box = {
      x: Math.round(at.x),
      y: Math.round(at.y),
      width: Math.round(node.width),
      height: Math.round(node.height)
    };
    if (node.type === 'layer') {
      operations.push({
        op: 'add',
        pageId: target.pageId,
        node: {
          type: 'layer',
          id,
          ...(parentId === undefined ? {} : { parentId }),
          ...(node.name === undefined ? {} : { name: node.name }),
          box,
          arrangement: node.arrangement,
          look: node.look ?? {}
        }
      });
      for (const child of node.children) {
        add(child, id, { x: 0, y: 0 });
      }

      return id;
    }

    const { type: _type, kind, width: _width, height: _height, look, ...fields } = node;
    operations.push({
      op: 'add',
      pageId: target.pageId,
      node: {
        type: 'object',
        kind,
        id,
        ...(parentId === undefined ? {} : { parentId }),
        box,
        look: look ?? {},
        ...fields
      }
    });

    return id;
  };
  const id = add(block, target.parentId, target.at);

  return { operations, id };
};
