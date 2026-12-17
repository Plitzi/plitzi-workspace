import { childrenOf, resizeFree } from '@plitzi/sdk-shared/sketch';

import { sketchReflowed } from '../reflow';

import type { SketchBox, SketchPage } from '@plitzi/sdk-shared/sketch';

type Size = { width: number; height: number };

/** Each node of a page given its new box — and, where it was made smaller, its new size of words — a version on. */
const withBoxes = (
  page: SketchPage,
  boxes: Record<string, SketchBox>,
  sizes: Record<string, number> = {}
): { page: SketchPage; moved: number } => {
  const nodes = { ...page.nodes };
  let moved = 0;
  for (const [id, box] of Object.entries(boxes)) {
    const node = nodes[id];
    const size = Object.hasOwn(sizes, id) ? sizes[id] : undefined;
    const same =
      box.x === node.box.x && box.y === node.box.y && box.width === node.box.width && box.height === node.box.height;
    if (same && size === undefined) {
      continue;
    }

    nodes[id] = {
      ...node,
      box,
      ...(size === undefined ? {} : { look: { ...node.look, fontSize: size } }),
      version: node.version + 1
    };
    moved += 1;
  }

  return { page: { ...page, nodes }, moved };
};

/**
 * A page once one of its holders — itself, or a free layer — is resized `from` one size `to` another: what it holds
 * where each one's anchor puts it (`resizeFree`), each one moved a version on, and how many moved, to be said.
 */
export const followHolder = (
  page: SketchPage,
  holderId: string,
  from: Size,
  to: Size
): { page: SketchPage; moved: number } => withBoxes(page, resizeFree(page, holderId, from, to));

const overlaps = (a: SketchBox, b: SketchBox): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/**
 * Whether what each holder of a page holds — the page, and every free layer — still fits it once followed: inside it
 * across, and on nothing it was not on before. What an arranged layer holds, it places.
 */
const fitsAcross = (before: SketchPage, after: SketchPage): boolean => {
  const holders = [
    { id: after.id, width: after.width },
    ...Object.values(after.nodes).flatMap(node =>
      node.type === 'layer' && node.arrangement.mode === 'free' ? [{ id: node.id, width: node.box.width }] : []
    )
  ];

  return holders.every(holder => {
    const members = childrenOf(after, holder.id);
    const inside = members.every(
      member => member.box.x >= -0.5 && member.box.x + member.box.width <= holder.width + 0.5
    );

    return (
      inside &&
      members.every((member, index) =>
        members
          .slice(index + 1)
          .every(
            other =>
              !overlaps(member.box, other.box) || overlaps(before.nodes[member.id].box, before.nodes[other.id].box)
          )
      )
    );
  });
};

/**
 * A page resized from `page` to `next`'s size: what it holds follows it by each one's anchor while that still fits;
 * made narrower than that, the page is laid out again for its width (`sketchReflowed`) — what has no room side by side
 * stacked, headings smaller — and comes out as tall as that needs.
 */
export const resizePage = (
  page: SketchPage,
  next: SketchPage
): { page: SketchPage; moved: number; laidOut: boolean } => {
  const followed = followHolder(next, page.id, page, next);
  if (next.width >= page.width || fitsAcross(page, followed.page)) {
    return { ...followed, laidOut: false };
  }

  const laid = sketchReflowed(page, next.width);
  const written = withBoxes(next, laid.boxes, laid.sizes);

  return { page: { ...written.page, height: Math.ceil(laid.height) }, moved: written.moved, laidOut: true };
};

/** What an answer says of what followed a resize: nothing when nothing did. */
export const followedSaid = (moved: number, laidOut = false): string =>
  moved === 0
    ? ''
    : laidOut
      ? ` — laid out again for its width: ${String(moved)} ${moved === 1 ? 'layer or object' : 'layers and objects'} moved, what had no room stacked`
      : ` — ${String(moved)} ${moved === 1 ? 'layer or object' : 'layers and objects'} followed it`;

/**
 * A page as `updatePage` would leave it at another size, what it holds included (`resizePage`): for what draws a
 * page while it is resized, so what it shows is what letting it go keeps.
 */
export const sketchPageResized = (page: SketchPage, size: Size): SketchPage =>
  size.width === page.width && size.height === page.height
    ? page
    : resizePage(page, { ...page, width: size.width, height: size.height }).page;
