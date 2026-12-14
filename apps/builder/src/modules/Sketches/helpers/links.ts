import { placeNodes } from '@plitzi/sdk-shared/sketch';

import type { SketchPage } from '@plitzi/sdk-shared/sketch';

/** An arrow from an object that leads somewhere to the page it goes to, on the sketch. */
export type LinkArrow = { id: string; from: { x: number; y: number }; to: { x: number; y: number }; path: string };

/** Every link of a sketch's pages as an arrow: from the object's right middle to the target page's left middle. */
export const linkArrowsOf = (pages: readonly SketchPage[]): LinkArrow[] => {
  const byId = new Map(pages.map(page => [page.id, page]));

  return pages.flatMap(page => {
    const placed = placeNodes(page);

    return Object.values(page.nodes).flatMap(node => {
      const target = node.type === 'object' && node.linkTo ? byId.get(node.linkTo) : undefined;
      if (!target || !Object.hasOwn(placed, node.id)) {
        return [];
      }

      const box = placed[node.id];
      const from = { x: page.x + box.x + box.width, y: page.y + box.y + box.height / 2 };
      const to = { x: target.x, y: target.y + target.height / 2 };
      const bend = Math.max(80, Math.abs(to.x - from.x) / 2);
      const path = `M${String(from.x)},${String(from.y)} C${String(from.x + bend)},${String(from.y)} ${String(to.x - bend)},${String(to.y)} ${String(to.x)},${String(to.y)}`;

      return [{ id: `${page.id}:${node.id}`, from, to, path }];
    });
  });
};
