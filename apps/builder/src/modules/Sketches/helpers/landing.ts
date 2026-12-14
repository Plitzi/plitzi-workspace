import { ancestorsOf, childrenOf, descendantsOf, placeNodes } from '@plitzi/sdk-shared/sketch';

import { freeLayer } from './autoLayout';
import { copiesOf, withInner } from './copies';

import type { SketchBox, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

type Point = { x: number; y: number };

const contains = (box: SketchBox, point: Point): boolean =>
  point.x >= box.x && point.x <= box.x + box.width && point.y >= box.y && point.y <= box.y + box.height;

/** Whether `box` holds all of `area`, give or take a pixel. */
const holds = (box: SketchBox, area: Area): boolean =>
  area.x >= box.x - 1 &&
  area.y >= box.y - 1 &&
  area.x + area.width <= box.x + box.width + 1 &&
  area.y + area.height <= box.y + box.height + 1;

/** Where something is let go on its page: a box, or a point (a box of no size). */
type Area = { x: number; y: number; width: number; height: number };

/**
 * What something let go over `area` (on the page) lands in: the innermost free layer that holds all of it — so it is
 * never left reaching out of what holds it — of those not being moved nor inside what is; else the page.
 */
export const containerAt = (page: SketchPage, drop: Point | Area, moving: readonly string[]): string => {
  const area: Area = 'width' in drop ? drop : { ...drop, width: 0, height: 0 };
  const away = new Set(moving);
  for (const id of moving) {
    const node = page.nodes[id];
    if (node.type === 'layer') {
      for (const inner of descendantsOf(page, id)) {
        away.add(inner.id);
      }
    }
  }

  const placed = placeNodes(page);
  const search = (parentId: string): string | undefined => {
    for (const child of childrenOf(page, parentId).toReversed()) {
      if (child.type !== 'layer' || away.has(child.id) || child.hidden || !holds(placed[child.id], area)) {
        continue;
      }

      // A column, row or grid would place it somewhere else than where it is let go: never what it lands in,
      // though a free layer inside one may be.
      return search(child.id) ?? (child.arrangement.mode === 'free' ? child.id : undefined);
    }

    return undefined;
  };

  return search(page.id) ?? page.id;
};

/**
 * Where what was dragged lands, as the steps that write it, each thing exactly where it was let go: kept in what holds
 * it when let go over it, else moved into the innermost free layer that holds all of it, or the page. A column, row or grid it is
 * taken from — or moved in — is first made free with everything else where it is drawn (`freeLayer`), so nothing moves
 * that was not moved. `drawn` is each moved node's box on the page as it was let go, `own` its box in what held it.
 */
export const landing = (
  page: SketchPage,
  drawn: Record<string, SketchBox>,
  own: Record<string, SketchBox>
): SketchOperation[] => {
  const ids = Object.keys(drawn).filter(id => Object.hasOwn(page.nodes, id));
  const placed = placeNodes(page);
  const holders = [...new Set(ids.map(id => page.nodes[id].parentId))].filter(
    holder => holder !== page.id && !ids.includes(holder)
  );
  const freed = holders.flatMap(holder => freeLayer(page, holder));

  const moves = ids.flatMap((id): SketchOperation[] => {
    const node = page.nodes[id];
    const box = drawn[id];
    const into = containerAt(page, box, ids);
    if (into === node.parentId) {
      return Object.hasOwn(own, id) ? [{ op: 'update', pageId: page.id, id, box: own[id] }] : [];
    }

    const origin = into === page.id ? { x: 0, y: 0 } : placed[into];

    return [
      { op: 'reparent', pageId: page.id, id, parentId: into },
      {
        op: 'update',
        pageId: page.id,
        id,
        box: { x: Math.round(box.x - origin.x), y: Math.round(box.y - origin.y), width: box.width, height: box.height }
      }
    ];
  });

  return [...freed, ...moves];
};

/** What a page made to hold what was taken out of another says of itself: how it is known to go when emptied. */
const TAKEN_OUT = 'Taken out of';

/** Whether a box's middle is off its page: let go there, what is dragged leaves the page. */
export const offPage = (page: Pick<SketchPage, 'width' | 'height'>, boxes: readonly SketchBox[]): boolean => {
  if (boxes.length === 0) {
    return false;
  }

  const left = Math.min(...boxes.map(box => box.x));
  const top = Math.min(...boxes.map(box => box.y));
  const right = Math.max(...boxes.map(box => box.x + box.width));
  const bottom = Math.max(...boxes.map(box => box.y + box.height));

  return !contains(
    { x: 0, y: 0, width: page.width, height: page.height, rotation: 0 },
    {
      x: (left + right) / 2,
      y: (top + bottom) / 2
    }
  );
};

/**
 * What is dragged off its page, let go on the sketch: onto the page under it — drawn where it was let go, on top of
 * what that page holds — or, on the empty ground, on a page of its own made there to its size. Copies with names of
 * their own are put there and the originals taken away, one change. `drawn` is each moved node's box on its page.
 */
export const carriedOut = (
  source: SketchPage,
  drawn: Record<string, SketchBox>,
  pages: readonly SketchPage[],
  newPageId: () => string
): { operations: SketchOperation[]; pageId: string; ids: string[] } | undefined => {
  const moved = Object.keys(drawn).filter(id => Object.hasOwn(source.nodes, id));
  const roots = moved.filter(id => !ancestorsOf(source, id).some(layer => moved.includes(layer.id)));
  if (roots.length === 0) {
    return undefined;
  }

  const boxes = roots.map(id => drawn[id]);
  const left = Math.min(...boxes.map(box => box.x));
  const top = Math.min(...boxes.map(box => box.y));
  const width = Math.max(...boxes.map(box => box.x + box.width)) - left;
  const height = Math.max(...boxes.map(box => box.y + box.height)) - top;
  const middle = { x: source.x + left + width / 2, y: source.y + top + height / 2 };
  const onto = pages.find(page => page.id !== source.id && contains({ ...page, rotation: 0 }, middle));
  const made = onto
    ? undefined
    : {
        id: newPageId(),
        x: Math.round(source.x + left),
        y: Math.round(source.y + top),
        width: Math.max(1, Math.ceil(width)),
        height: Math.max(1, Math.ceil(height))
      };
  const into: SketchPage = onto ?? { ...source, ...(made ?? {}), nodes: {} };
  const copies = copiesOf(withInner(source, roots), into, false);
  const placedOnto = onto ? placeNodes(onto) : {};
  const rootOf = new Map(roots.map((id, index) => [copies.ids[index], id]));
  const nodes = copies.nodes.map(node => {
    const original = rootOf.get(node.id);
    if (original === undefined) {
      return node;
    }

    const box = drawn[original];
    const x = onto ? source.x + box.x - onto.x : box.x - left;
    const y = onto ? source.y + box.y - onto.y : box.y - top;
    // On another page, into the free layer there that holds all of it, where it was let go.
    const parentId = onto ? containerAt(onto, { x, y, width: box.width, height: box.height }, []) : into.id;
    const origin = parentId === into.id ? { x: 0, y: 0 } : placedOnto[parentId];
    const above = Math.max(0, ...childrenOf(into, parentId).map(each => each.z));

    return {
      ...node,
      parentId,
      z: above + node.z,
      box: {
        ...node.box,
        x: Math.round(x - origin.x),
        y: Math.round(y - origin.y),
        width: box.width,
        height: box.height
      }
    };
  });
  const name = roots.length === 1 ? (source.nodes[roots[0]].name ?? 'Taken out') : 'Taken out';
  // A page made only to hold what was taken out goes when the last of it is taken away again.
  const taken = new Set(withInner(source, roots).map(node => node.id));
  // What they leave keeps its place: a column, row or grid they are taken out of is freed first.
  const freedFrom = [...new Set(roots.map(id => source.nodes[id].parentId))]
    .filter(holder => holder !== source.id)
    .flatMap(holder => freeLayer(source, holder));
  const emptied = source.note?.startsWith(TAKEN_OUT) === true && Object.keys(source.nodes).every(id => taken.has(id));

  return {
    pageId: into.id,
    ids: copies.ids,
    operations: [
      ...(made
        ? [
            {
              op: 'addPage' as const,
              title: name,
              breakpoint: source.breakpoint,
              note: `${TAKEN_OUT} “${source.title}”.`,
              ...made
            }
          ]
        : []),
      { op: 'put', pageId: into.id, nodes },
      ...(emptied ? [] : freedFrom),
      emptied ? { op: 'deletePage', pageId: source.id } : { op: 'delete', pageId: source.id, ids: roots }
    ]
  };
};
