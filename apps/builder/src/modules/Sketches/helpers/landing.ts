import { childrenOf, descendantsOf, placeNodes } from '@plitzi/sdk-shared/sketch';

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
