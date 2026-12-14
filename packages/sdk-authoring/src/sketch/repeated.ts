import { ancestorsOf, childrenOf } from '@plitzi/sdk-shared/sketch';

import { digest } from './digest';

import type { SketchNode, SketchPage } from '@plitzi/sdk-shared/sketch';

/**
 * Blocks drawn more than once — the same header on every page, the same card three times — that a conversion may
 * make one component of the space, each only if the person says so (RFC 0022): never made silently.
 */
export type SketchRepeatedBlock = {
  /** What tells this block from another: a digest of its shape, as drawn. */
  key: string;
  /** What it is called: its layer's name, or what it holds. */
  label: string;
  occurrences: { pageId: string; nodeId: string }[];
};

/** A layer or object as drawn, whatever its id and its place: what another drawn the same has the same of. */
const shapeOf = (page: SketchPage, node: SketchNode, placed: boolean): unknown => {
  const size = [Math.round(node.box.width), Math.round(node.box.height)];
  const at = placed ? [Math.round(node.box.x), Math.round(node.box.y)] : [];
  if (node.type === 'layer') {
    const free = node.arrangement.mode === 'free';

    return {
      layer: node.arrangement,
      look: node.look,
      size,
      at,
      holds: childrenOf(page, node.id).map(child => shapeOf(page, child, free))
    };
  }

  const { kind, text, src, alt, placeholder, look, classes, component, shape } = node;

  return { kind, text, src, alt, placeholder, look, classes, component, shape, size, at };
};

const labelOf = (page: SketchPage, node: SketchNode): string => {
  if (node.name) {
    return node.name;
  }

  const words = childrenOf(page, node.id).find(child => child.type === 'object' && child.text);

  return words?.type === 'object' && words.text ? `Block “${words.text.slice(0, 30)}”` : 'Repeated block';
};

/**
 * The layers drawn the same at least twice across `pages` — the largest such blocks, never one inside another that
 * repeats with it — in the pages' order.
 */
export const sketchRepeatedBlocks = (pages: readonly SketchPage[]): SketchRepeatedBlock[] => {
  const found = new Map<string, SketchRepeatedBlock>();
  for (const page of pages) {
    for (const node of Object.values(page.nodes)) {
      if (node.type !== 'layer' || node.hidden || childrenOf(page, node.id).length === 0) {
        continue;
      }

      const key = digest(shapeOf(page, node, false));
      const block = found.get(key) ?? { key, label: labelOf(page, node), occurrences: [] };
      block.occurrences.push({ pageId: page.id, nodeId: node.id });
      found.set(key, block);
    }
  }

  const repeated = [...found.values()].filter(block => block.occurrences.length > 1);
  const pageOf = new Map(pages.map(page => [page.id, page]));
  const insideAnother = (block: SketchRepeatedBlock): boolean =>
    block.occurrences.every(({ pageId, nodeId }) => {
      const page = pageOf.get(pageId);

      return (
        page !== undefined &&
        ancestorsOf(page, nodeId).some(ancestor =>
          repeated.some(
            other =>
              other !== block && other.occurrences.some(each => each.pageId === pageId && each.nodeId === ancestor.id)
          )
        )
      );
    });

  return repeated.filter(block => !insideAnother(block));
};
