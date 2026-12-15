import type { PlacedBox, SketchNode, SketchObject, SketchPage } from '@plitzi/sdk-shared/sketch';

/** How far above a field its label may end, in the page's pixels: more, and it reads as words of their own. */
const LABEL_GAP_MOST = 24;

/** How far a label may run into its field's top — a box drawn a hair low still reads as above it. */
const LABEL_OVERLAP_MOST = 4;

const isObject = (node: SketchNode | undefined): node is SketchObject => node?.type === 'object';

/** How much of the narrower of two boxes the other covers across, 0 to 1. */
const acrossShare = (a: PlacedBox, b: PlacedBox): number => {
  const covered = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);

  return covered <= 0 ? 0 : covered / Math.min(a.width, b.width);
};

/**
 * The words a sketch draws just above a field as its label, by the field's id: a text in the same layer, ending at
 * most `LABEL_GAP_MOST` px above the field, over at least half of the narrower's width — the nearest when several
 * are. A field that says its own words (`text`) has none found, and a text is one field's label at most.
 *
 * Converted, the label is the field's — `formControl`'s `label`, which a screen reader announces with it — and not
 * an element of its own beside it: that left every field nameless and a loose text no one could tie to it.
 */
export const sketchFieldLabelsOf = (
  page: Pick<SketchPage, 'nodes'>,
  placed: Readonly<Record<string, PlacedBox>>
): Map<string, SketchObject> => {
  const nodes = Object.values(page.nodes);
  const fields = nodes.filter(
    (node): node is SketchObject => isObject(node) && node.kind === 'input' && !node.text?.trim()
  );
  const labels = new Map<string, SketchObject>();
  const taken = new Set<string>();
  for (const field of fields) {
    const box = placed[field.id];
    const nearest = nodes
      .filter(
        (node): node is SketchObject =>
          isObject(node) &&
          node.kind === 'text' &&
          node.parentId === field.parentId &&
          Boolean(node.text?.trim()) &&
          !taken.has(node.id)
      )
      .map(text => ({ text, gap: box.y - (placed[text.id].y + placed[text.id].height) }))
      .filter(
        ({ text, gap }) =>
          gap >= -LABEL_OVERLAP_MOST && gap <= LABEL_GAP_MOST && acrossShare(placed[text.id], box) >= 0.5
      )
      .sort((a, b) => a.gap - b.gap)
      .at(0);
    if (nearest) {
      labels.set(field.id, nearest.text);
      taken.add(nearest.text.id);
    }
  }

  return labels;
};
