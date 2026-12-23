import type { CssInput } from '../style/types';
import type { PlacedBox, SketchArrangement, SketchNode } from '@plitzi/sdk-shared/sketch';

/** The room a phone gives what a page holds: its width less a margin at each side. */
const PHONE_ROOM = 360;

/**
 * How an arranged layer places what it holds on a phone, where it says no more than a desktop's: a row that does not
 * fit there stacks, a grid keeps the columns that do. A sketch reflows both on its own (`reflow`); written as drawn,
 * three plans side by side were squeezed into a phone's width.
 */
export const phoneArrangement = (arranged: SketchArrangement, members: readonly PlacedBox[]): CssInput => {
  if (members.length < 2 || arranged.mode === 'free' || arranged.mode === 'column') {
    return {};
  }

  const room = PHONE_ROOM - arranged.padding * 2;
  if (arranged.mode === 'grid') {
    const widest = Math.max(...members.map(box => box.width));
    const fit = Math.min(arranged.columns, Math.max(1, Math.floor((room + arranged.gap) / (widest + arranged.gap))));
    const columns = (count: number): string => `repeat(${String(count)}, minmax(0, 1fr))`;

    return fit < arranged.columns
      ? { 'grid-template-columns': { desktop: columns(arranged.columns), mobile: columns(fit) } }
      : {};
  }

  const across = members.reduce((sum, box) => sum + box.width, 0) + arranged.gap * (members.length - 1);

  return across > room ? { 'flex-direction': { desktop: 'row', mobile: 'column' } } : {};
};

/** What a heading is drawn at when it says no size: a section's, as the space draws one (`h2`). */
const HEADING_SIZE = 32;

/**
 * The heading a page is titled by — its `h1`, the one that every page has once: the largest, and of those the first
 * from the top. A page whose headings are all a section's has no title for a reader who jumps by them.
 */
export const pageTitleOf = (nodes: readonly SketchNode[], placed: Record<string, PlacedBox>): string | undefined => {
  let title: { id: string; size: number; y: number } | undefined;
  for (const node of nodes) {
    if (node.type !== 'object' || node.kind !== 'heading' || node.hidden || !Object.hasOwn(placed, node.id)) {
      continue;
    }

    const size = node.look.fontSize ?? HEADING_SIZE;
    const { y } = placed[node.id];
    if (!title || size > title.size || (size === title.size && y < title.y)) {
      title = { id: node.id, size, y };
    }
  }

  return title?.id;
};
