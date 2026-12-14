import { ancestorsOf, childrenOf, descendantsOf, placeNodes } from '@plitzi/sdk-shared/sketch';

import { copiesOf, withInner } from './copies';

import type { SketchBox, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

type Point = { x: number; y: number };

const contains = (box: SketchBox, point: Point): boolean =>
  point.x >= box.x && point.x <= box.x + box.width && point.y >= box.y && point.y <= box.y + box.height;

/**
 * What a node let go with its middle at `drop` (on the page) lands in: the innermost layer under it, of those not being
 * moved nor inside what is — else the page. What is drawn later is on top, so it is found first.
 */
export const containerAt = (page: SketchPage, drop: Point, moving: readonly string[]): string => {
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
      if (child.type !== 'layer' || away.has(child.id) || child.hidden || !contains(placed[child.id], drop)) {
        continue;
      }

      return search(child.id) ?? child.id;
    }

    return undefined;
  };

  return search(page.id) ?? page.id;
};

/**
 * Where what was dragged lands, as the steps that write it: kept in what holds it when let go over it, else moved into
 * what is under its middle — the page, or a layer — drawn where it was let go; into a column, row or grid, at the
 * place its middle reached among the members. `drawn` is each moved node's box on the page as it was let go, `own`
 * its box in what held it.
 */
export const landing = (
  page: SketchPage,
  drawn: Record<string, SketchBox>,
  own: Record<string, SketchBox>
): SketchOperation[] => {
  const ids = Object.keys(drawn).filter(id => Object.hasOwn(page.nodes, id));
  const placed = placeNodes(page);
  const arranged = (id: string) => {
    const layer = id === page.id ? undefined : page.nodes[id];

    return layer?.type === 'layer' && layer.arrangement.mode !== 'free' ? layer.arrangement.mode : undefined;
  };

  return ids.flatMap((id): SketchOperation[] => {
    const node = page.nodes[id];
    const box = drawn[id];
    const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const into = containerAt(page, middle, ids);
    if (into === node.parentId) {
      return Object.hasOwn(own, id) ? [{ op: 'update', pageId: page.id, id, box: own[id] }] : [];
    }

    const reparent: SketchOperation = { op: 'reparent', pageId: page.id, id, parentId: into };
    const mode = arranged(into);
    if (!mode) {
      const origin = into === page.id ? { x: 0, y: 0 } : placed[into];

      return [
        reparent,
        {
          op: 'update',
          pageId: page.id,
          id,
          box: {
            x: Math.round(box.x - origin.x),
            y: Math.round(box.y - origin.y),
            width: box.width,
            height: box.height
          }
        }
      ];
    }

    // Into a column, row or grid: last, then back past each member its middle did not reach.
    const members = childrenOf(page, into).filter(member => !member.hidden && !ids.includes(member.id));
    const past = members.filter(member => {
      const at = placed[member.id];
      const centre = { x: at.x + at.width / 2, y: at.y + at.height / 2 };

      return mode === 'row'
        ? centre.x > middle.x
        : mode === 'column'
          ? centre.y > middle.y
          : at.y > middle.y || (at.y <= middle.y && at.y + at.height >= middle.y && centre.x > middle.x);
    }).length;

    return [
      reparent,
      ...Array.from({ length: past }, (): SketchOperation => ({ op: 'order', pageId: page.id, id, to: 'backward' }))
    ];
  });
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
    // On another page, into the layer under its middle there too: a free one where it was let go, or the end of a
    // column, row or grid.
    const parentId = onto ? containerAt(onto, { x: x + box.width / 2, y: y + box.height / 2 }, []) : into.id;
    const holder = parentId === into.id ? undefined : into.nodes[parentId];
    const arranged = holder?.type === 'layer' && holder.arrangement.mode !== 'free';
    const origin = holder ? placedOnto[parentId] : { x: 0, y: 0 };
    const above = Math.max(0, ...childrenOf(into, parentId).map(each => each.z));

    return {
      ...node,
      parentId,
      z: above + node.z,
      box: {
        ...node.box,
        x: arranged ? 0 : Math.round(x - origin.x),
        y: arranged ? 0 : Math.round(y - origin.y),
        width: box.width,
        height: box.height
      }
    };
  });
  const name = roots.length === 1 ? (source.nodes[roots[0]].name ?? 'Taken out') : 'Taken out';
  // A page made only to hold what was taken out goes when the last of it is taken away again.
  const taken = new Set(withInner(source, roots).map(node => node.id));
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
      emptied ? { op: 'deletePage', pageId: source.id } : { op: 'delete', pageId: source.id, ids: roots }
    ]
  };
};
