import {
  SKETCH_PAGE_SIZES,
  blockOperations,
  buildSketchBlock,
  sketchBlock,
  sketchClearSpot,
  sketchTemplateOperations
} from '@plitzi/sdk-authoring';
import { childrenOf } from '@plitzi/sdk-shared/sketch';

import { copiesOf } from './copies';
import { newSketchNodeId } from './ids';

import type { SketchBlockEntry, SketchPageTemplate, SketchSpace } from '@plitzi/sdk-authoring';
import type { Sketch, SketchBlock, SketchOperation, SketchPage, SketchPageWidth } from '@plitzi/sdk-shared/sketch';

/** Where the page's content ends: the bottom of what sits on it, or its top when nothing does. */
export const contentBottom = (page: Pick<SketchPage, 'id' | 'nodes'>): number =>
  Math.max(0, ...childrenOf(page, page.id).map(node => node.box.y + node.box.height));

/**
 * A block of the library put on a page, the page's width: where it is dropped (`y`, in the page's coordinates), or
 * under what the page holds — the page made taller when the block reaches past it.
 */
export const blockOnPage = (
  page: SketchPage,
  block: SketchBlockEntry,
  space: Pick<SketchSpace, 'colors'>,
  y?: number
): { operations: SketchOperation[]; id: string } => {
  const built = buildSketchBlock(block, page.width, space);
  const top = Math.round(Math.max(0, Math.min(y ?? contentBottom(page), contentBottom(page))));
  const { operations, id } = blockOperations(built, { pageId: page.id, at: { x: 0, y: top } }, newSketchNodeId);
  const reaches = Math.ceil(top + built.height);

  return {
    id,
    operations:
      reaches > page.height ? [{ op: 'updatePage', pageId: page.id, height: reaches }, ...operations] : operations
  };
};

/**
 * A new page made from a template: where it is dropped, or clear of everything on the sketch — at a width, its
 * blocks stacked down it. Its id, to select it.
 */
export const templatePage = (
  template: SketchPageTemplate,
  state: { sketch: Pick<Sketch, 'pageIds' | 'notes' | 'references'>; pages: Record<string, SketchPage> },
  space: Pick<SketchSpace, 'colors'>,
  options: { at?: { x: number; y: number }; breakpoint?: SketchPageWidth } = {}
): { operations: SketchOperation[]; id: string } => {
  const breakpoint = options.breakpoint ?? 'desktop';
  const size = SKETCH_PAGE_SIZES[breakpoint];
  const at = options.at ?? sketchClearSpot(state, size);
  const id = newSketchNodeId('page');
  const title = template.id === 'blank' ? `Page ${String(state.sketch.pageIds.length + 1)}` : template.title;

  return {
    id,
    operations: sketchTemplateOperations(
      template,
      { id, title, breakpoint, width: size.width, height: size.height, x: Math.round(at.x), y: Math.round(at.y) },
      space,
      newSketchNodeId
    )
  };
};

/** An empty page filled from a template: its blocks stacked down it, the page as tall as they are. */
export const templateIntoPage = (
  page: SketchPage,
  template: SketchPageTemplate,
  space: Pick<SketchSpace, 'colors'>
): SketchOperation[] => {
  const operations: SketchOperation[] = [];
  let y = 0;
  for (const block of template.blocks.flatMap(id => sketchBlock(id) ?? [])) {
    const built = buildSketchBlock(block, page.width, space);
    operations.push(...blockOperations(built, { pageId: page.id, at: { x: 0, y } }, newSketchNodeId).operations);
    y += built.height;
  }

  const title = page.title.startsWith('Page ') && template.id !== 'blank' ? { title: template.title } : {};

  return [{ op: 'updatePage', pageId: page.id, height: Math.max(page.height, Math.ceil(y)), ...title }, ...operations];
};

/**
 * A kept block put on a page: copies of its layers and objects with names of their own, its top left where it is
 * dropped (`at`, in the page's coordinates) or under what the page holds — the page made taller when it reaches past it.
 */
export const keptOnPage = (
  page: SketchPage,
  block: SketchBlock,
  at?: { x: number; y: number }
): { operations: SketchOperation[]; ids: string[] } => {
  // Where it is dropped, else centred across the page.
  const left = Math.round(Math.max(0, Math.min(at?.x ?? (page.width - block.width) / 2, page.width - block.width)));
  const top = Math.round(Math.max(0, at?.y ?? contentBottom(page)));
  const copies = copiesOf(block.nodes, page, false);
  const roots = new Set(copies.ids);
  // On top of what the page holds, in the block's own order.
  const above = Math.max(0, ...childrenOf(page, page.id).map(node => node.z));
  const nodes = copies.nodes.map(node =>
    roots.has(node.id)
      ? { ...node, z: above + node.z, box: { ...node.box, x: node.box.x + left, y: node.box.y + top } }
      : node
  );
  const reaches = Math.ceil(top + block.height);

  return {
    ids: copies.ids,
    operations: [
      ...(reaches > page.height ? [{ op: 'updatePage' as const, pageId: page.id, height: reaches }] : []),
      { op: 'put', pageId: page.id, nodes }
    ]
  };
};
