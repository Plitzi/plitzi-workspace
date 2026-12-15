import { childrenOf, placeNodes } from '@plitzi/sdk-shared/sketch';

import { copiesOf, withInner } from './copies';
import { newSketchNodeId } from './ids';
import { KIND_WORDS } from './kinds';
import { clearSpot } from './placing';

import type {
  SketchLook,
  SketchLookPatch,
  SketchNode,
  SketchObjectKind,
  SketchOperation,
  SketchPage
} from '@plitzi/sdk-shared/sketch';

/**
 * What the editor's commands write — each the operations of `sdk-authoring` it is, with the names of anything new
 * given here, so what this builder shows and what the server keeps are the same things by the same names.
 */

/** A new object of a kind on a page, centred on `at` (the page's coordinates): its operation and its name. */
export const addObject = (
  page: SketchPage,
  kind: SketchObjectKind,
  at: { x: number; y: number },
  componentId?: string,
  /** Put where it is asked, as a click puts it, rather than in the nearest clear spot. */
  exact = false
): { operations: SketchOperation[]; id: string } => {
  const id = newSketchNodeId(kind);
  const sizes: Partial<Record<SketchObjectKind, { width: number; height: number }>> = {
    heading: { width: 560, height: 56 },
    text: { width: 480, height: 48 },
    button: { width: 180, height: 48 },
    link: { width: 160, height: 44 },
    input: { width: 320, height: 72 },
    image: { width: 480, height: 320 },
    icon: { width: 48, height: 48 },
    shape: { width: 320, height: 200 },
    component: { width: 384, height: 320 }
  };
  const size = sizes[kind] ?? { width: 200, height: 100 };
  const words = KIND_WORDS[kind];
  const asked = {
    x: Math.round(Math.min(Math.max(at.x - size.width / 2, 0), Math.max(0, page.width - size.width))),
    y: Math.round(Math.min(Math.max(at.y - size.height / 2, 0), Math.max(0, page.height - size.height)))
  };
  const spot = exact ? asked : clearSpot(page, size, asked);

  return {
    id,
    operations: [
      {
        op: 'add',
        pageId: page.id,
        node: {
          type: 'object',
          kind,
          id,
          box: { ...spot, ...size, rotation: 0 },
          ...(words === undefined ? {} : { text: words }),
          ...(kind === 'image' ? { alt: '' } : {}),
          ...(kind === 'shape'
            ? { shape: 'rectangle' as const, look: { fill: 'rgba(127, 127, 127, 0.16)', radius: 16 } }
            : {}),
          ...(kind === 'component' && componentId ? { component: { id: componentId, props: {} } } : {})
        }
      }
    ]
  };
};

/** A layer made of what is selected — of one parent — keeping where each is drawn: ⌘G. */
export const group = (page: SketchPage, ids: readonly string[]): { operations: SketchOperation[]; id?: string } => {
  const nodes = ids.flatMap(id => (Object.hasOwn(page.nodes, id) ? [page.nodes[id]] : []));
  const parents = new Set(nodes.map(node => node.parentId));
  if (nodes.length === 0 || parents.size !== 1) {
    return { operations: [] };
  }

  const id = newSketchNodeId('layer');

  return {
    id,
    operations: [
      {
        op: 'add',
        pageId: page.id,
        node: { type: 'layer', id, parentId: nodes[0].parentId, members: nodes.map(node => node.id) }
      }
    ]
  };
};

/** An empty free layer on a page, its middle at `at` (page pixels) — kept inside the page. */
export const emptyLayer = (
  page: SketchPage,
  at: { x: number; y: number }
): { operations: SketchOperation[]; id: string } => {
  const id = newSketchNodeId('layer');
  const width = Math.min(600, page.width);
  const height = Math.min(320, page.height);
  const box = {
    x: Math.round(Math.min(Math.max(at.x - width / 2, 0), page.width - width)),
    y: Math.round(Math.min(Math.max(at.y - height / 2, 0), page.height - height)),
    width,
    height,
    rotation: 0
  };

  return {
    id,
    operations: [
      { op: 'add', pageId: page.id, node: { type: 'layer', id, box, arrangement: { mode: 'free' }, look: {} } }
    ]
  };
};

/** A layer undone: what it holds put where it is drawn, in what held the layer, and the layer gone — ⇧⌘G. */
export const ungroup = (page: SketchPage, layerId: string): SketchOperation[] => {
  const layer = Object.hasOwn(page.nodes, layerId) ? page.nodes[layerId] : undefined;
  if (layer?.type !== 'layer') {
    return [];
  }

  return [
    ...childrenOf(page, layer.id).map((child): SketchOperation => ({
      op: 'reparent',
      pageId: page.id,
      id: child.id,
      parentId: layer.parentId
    })),
    { op: 'delete', pageId: page.id, ids: [layer.id] }
  ];
};

/** What is selected moved by the arrows: a pixel, ten with ⇧ — what a column places is left where it is. */
export const nudge = (page: SketchPage, ids: readonly string[], dx: number, dy: number): SketchOperation[] =>
  ids.flatMap(id => {
    const node = Object.hasOwn(page.nodes, id) ? page.nodes[id] : undefined;

    return node && !node.locked
      ? [{ op: 'update' as const, pageId: page.id, id, box: { x: node.box.x + dx, y: node.box.y + dy } }]
      : [];
  });

/** Copies of what is selected, put on a page with names of their own: ⌘D on the same page, ⌘V on any. */
export const pasteOnto = (
  page: SketchPage,
  nodes: readonly SketchNode[],
  samePage: boolean
): { operations: SketchOperation[]; ids: string[] } => {
  const copies = copiesOf(nodes, page, samePage);

  return copies.nodes.length === 0
    ? { operations: [], ids: [] }
    : { operations: [{ op: 'put', pageId: page.id, nodes: copies.nodes }], ids: copies.ids };
};

/**
 * A look copied (⌥⌘C) put on what is selected (⌥⌘V): each takes it whole — what it had and the look has not, let go
 * of — so it looks as what it was copied from does. Its box, words and layout stay its own.
 */
export const styledLike = (page: SketchPage, ids: readonly string[], look: SketchLook): SketchOperation[] =>
  ids.flatMap((id): SketchOperation[] => {
    const node = Object.hasOwn(page.nodes, id) ? page.nodes[id] : undefined;
    if (!node || node.locked) {
      return [];
    }

    const dropped: SketchLookPatch = Object.fromEntries(
      Object.keys(node.look)
        .filter(key => !Object.hasOwn(look, key))
        .map(key => [key, null])
    );

    return [{ op: 'update', pageId: page.id, id, look: { ...dropped, ...look } }];
  });

/** What is selected, with what each layer of it holds: what a copy takes. */
export const copyOf = (page: SketchPage, ids: readonly string[]): SketchNode[] => withInner(page, ids);

/** The node of a page under a point (the page's coordinates): the one drawn on top, a layer only where nothing is. */
export const nodeAt = (page: SketchPage, point: { x: number; y: number }): string | undefined => {
  const placed = placeNodes(page);
  const inside = Object.entries(placed).filter(
    ([id, box]) =>
      !page.nodes[id].hidden &&
      point.x >= box.x &&
      point.x <= box.x + box.width &&
      point.y >= box.y &&
      point.y <= box.y + box.height
  );

  return inside.at(-1)?.[0];
};

/**
 * Another take on a page: a copy of it with names of its own — at its width, with its note and the token values tried
 * on it — laid clear of the sketch's pages.
 */
export const duplicatePage = (
  page: SketchPage,
  title = `${page.title} (copy)`
): { operations: SketchOperation[]; id: string } => {
  const id = newSketchNodeId('page');
  const copies = copiesOf(Object.values(page.nodes), { ...page, id, nodes: {} }, false);
  const tried = Object.fromEntries(
    Object.entries(page.tries).flatMap(([token, value]) => (value === undefined ? [] : [[token, value]]))
  );

  return {
    id,
    operations: [
      {
        op: 'addPage',
        id,
        title,
        breakpoint: page.breakpoint,
        ...(page.fidelity ? { fidelity: page.fidelity } : {}),
        ...(page.scheme ? { scheme: page.scheme } : {}),
        width: page.width,
        height: page.height,
        ...(page.note ? { note: page.note } : {}),
        source: { kind: 'sketch-page', pageId: page.id }
      },
      ...(Object.keys(tried).length > 0 ? [{ op: 'updatePage' as const, pageId: id, tries: tried }] : []),
      ...(copies.nodes.length > 0 ? [{ op: 'put' as const, pageId: id, nodes: copies.nodes }] : [])
    ]
  };
};
