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

/** Whether a page is the sketch's loose one: what is put down outside every page, drawn with no page around it. */
export const isLoose = (page: Pick<SketchPage, 'source'>): boolean => page.source.kind === 'loose';

type Absolute = { id: string; box: SketchBox };

/**
 * The loose page fitted to what it holds once `tops` are its top layers and objects, each at its box on the sketch:
 * the page moved and sized to their bounds, each put back where it is drawn — or the page gone when it holds none.
 */
const fitLoose = (loose: SketchPage, tops: readonly Absolute[]): SketchOperation[] => {
  if (tops.length === 0) {
    return [{ op: 'deletePage', pageId: loose.id }];
  }

  const bounds = {
    x: Math.round(Math.min(...tops.map(top => top.box.x))),
    y: Math.round(Math.min(...tops.map(top => top.box.y))),
    width: 0,
    height: 0
  };
  bounds.width = Math.max(1, Math.ceil(Math.max(...tops.map(top => top.box.x + top.box.width)) - bounds.x));
  bounds.height = Math.max(1, Math.ceil(Math.max(...tops.map(top => top.box.y + top.box.height)) - bounds.y));

  return [
    { op: 'updatePage', pageId: loose.id, ...bounds },
    ...tops.map((top): SketchOperation => ({
      op: 'update',
      pageId: loose.id,
      id: top.id,
      box: { x: Math.round(top.box.x - bounds.x), y: Math.round(top.box.y - bounds.y) }
    }))
  ];
};

/** The loose page's top layers and objects at their boxes on the sketch, but those `leaving`. */
const looseTops = (loose: SketchPage, leaving: ReadonlySet<string>): Absolute[] =>
  childrenOf(loose, loose.id)
    .filter(node => !leaving.has(node.id))
    .map(node => ({ id: node.id, box: { ...node.box, x: loose.x + node.box.x, y: loose.y + node.box.y } }));

/**
 * What is dragged off its page, let go on the sketch, exactly where it is let go: onto the page under it — into the
 * free layer there that holds all of it — or, on the empty ground, loose: on the sketch's loose page, drawn with no
 * page around it, which grows to hold it (and is made the first time). Copies with names of their own are put there and
 * the originals taken away, one change; moved about the ground, what is loose only moves. `drawn` is each moved node's
 * box on its page.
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

  // Each where it was let go, on the sketch.
  const absolute = roots.map(id => ({
    id,
    box: { ...drawn[id], x: source.x + drawn[id].x, y: source.y + drawn[id].y }
  }));
  const left = Math.min(...absolute.map(each => each.box.x));
  const top = Math.min(...absolute.map(each => each.box.y));
  const right = Math.max(...absolute.map(each => each.box.x + each.box.width));
  const bottom = Math.max(...absolute.map(each => each.box.y + each.box.height));
  const middle = { x: (left + right) / 2, y: (top + bottom) / 2 };
  const onto = pages.find(
    page => page.id !== source.id && !isLoose(page) && contains({ ...page, rotation: 0 }, middle)
  );
  const loose = pages.find(page => isLoose(page));
  const leaving = new Set(roots);

  // Moved about the ground, what is loose only moves: the loose page fitted to where everything now is.
  if (!onto && isLoose(source)) {
    return {
      pageId: source.id,
      ids: roots,
      operations: fitLoose(source, [...looseTops(source, leaving), ...absolute])
    };
  }

  const into: SketchPage = onto ?? loose ?? { ...source, id: newPageId(), source: { kind: 'loose' }, nodes: {} };
  const copies = copiesOf(withInner(source, roots), into, false);
  const rootOf = new Map(roots.map((id, index) => [copies.ids[index], id]));
  const placedOnto = onto ? placeNodes(onto) : {};
  const nodes = copies.nodes.map(node => {
    const original = rootOf.get(node.id);
    if (original === undefined) {
      return node;
    }

    const box = drawn[original];
    const x = source.x + box.x - into.x;
    const y = source.y + box.y - into.y;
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

  // Loose, the page is fitted to all it holds: what was there, at its place on the sketch, and what is let go.
  const ground: SketchOperation[] = onto
    ? []
    : loose
      ? fitLoose(loose, [...looseTops(loose, new Set()), ...absolute])
      : [
          {
            op: 'addPage',
            id: into.id,
            title: 'Loose on the sketch',
            source: { kind: 'loose' },
            x: Math.round(left),
            y: Math.round(top),
            width: Math.max(1, Math.ceil(right - left)),
            height: Math.max(1, Math.ceil(bottom - top))
          }
        ];
  // Put on the loose page as fitted: each copy where it was let go, from the fitted page's corner.
  const fitted = ground.find(operation => operation.op === 'updatePage' || operation.op === 'addPage');
  const corner =
    fitted?.op === 'updatePage' || fitted?.op === 'addPage'
      ? { x: fitted.x ?? into.x, y: fitted.y ?? into.y }
      : { x: into.x, y: into.y };
  const shifted = onto
    ? nodes
    : nodes.map(node =>
        rootOf.has(node.id)
          ? { ...node, box: { ...node.box, x: node.box.x + into.x - corner.x, y: node.box.y + into.y - corner.y } }
          : node
      );

  // What they leave keeps its place: a column, row or grid they are taken out of is freed first. Taken from the loose
  // page, it is fitted to what stays — or goes, emptied.
  const freedFrom = [...new Set(roots.map(id => source.nodes[id].parentId))]
    .filter(holder => holder !== source.id)
    .flatMap(holder => freeLayer(source, holder));
  const leave: SketchOperation[] = isLoose(source)
    ? looseTops(source, leaving).length === 0
      ? [{ op: 'deletePage', pageId: source.id }]
      : [{ op: 'delete', pageId: source.id, ids: roots }, ...fitLoose(source, looseTops(source, leaving))]
    : [...freedFrom, { op: 'delete', pageId: source.id, ids: roots }];

  return {
    pageId: into.id,
    ids: copies.ids,
    operations: [...ground, { op: 'put', pageId: into.id, nodes: shifted }, ...leave]
  };
};

/**
 * Copies of what was dragged with ⌥, let go where the drag left it — each with a name of its own and what a layer
 * holds with it, in what held the original, on top of it — the originals left as they were.
 */
export const copiedTo = (
  page: SketchPage,
  own: Record<string, SketchBox>
): { operations: SketchOperation[]; ids: string[] } => {
  const moved = Object.keys(own).filter(id => Object.hasOwn(page.nodes, id));
  const roots = moved.filter(id => !ancestorsOf(page, id).some(layer => moved.includes(layer.id)));
  if (roots.length === 0) {
    return { operations: [], ids: [] };
  }

  const copies = copiesOf(withInner(page, roots), page, false);
  const rootOf = new Map(roots.map((id, index) => [copies.ids[index], id]));
  const nodes = copies.nodes.map(node => {
    const original = rootOf.get(node.id);
    if (original === undefined) {
      return node;
    }

    const holder = page.nodes[original].parentId;
    const above = Math.max(0, ...childrenOf(page, holder).map(each => each.z));

    return { ...node, parentId: holder, z: above + node.z, box: { ...node.box, ...own[original] } };
  });
  // A column, row or grid copied into is freed first, everything where it is drawn: nothing moves that was not moved.
  const freed = [...new Set(roots.map(id => page.nodes[id].parentId))]
    .filter(holder => holder !== page.id)
    .flatMap(holder => freeLayer(page, holder));

  return { operations: [...freed, { op: 'put', pageId: page.id, nodes }], ids: copies.ids };
};
