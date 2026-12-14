import { buildSketchBlock, sketchBlock } from './catalogue';
import { blockOperations } from './spec';

import type { SketchSpace } from '../space';
import type { SketchOperation, SketchPageWidth } from '@plitzi/sdk-shared/sketch';

/** What a new page can start as: a name, what it is for, and the blocks it is made of, top to bottom. */
export type SketchPageTemplate = { id: string; title: string; what: string; blocks: readonly string[] };

/** The page templates a new page starts from, in the order the library offers them: blank first. */
export const SKETCH_PAGE_TEMPLATES: readonly SketchPageTemplate[] = [
  { id: 'blank', title: 'Blank', what: 'An empty page', blocks: [] },
  {
    id: 'landing',
    title: 'Landing page',
    what: 'A top bar, a hero, what it does, who says so, a call to action and a footer',
    blocks: ['navigation', 'hero-split', 'logos', 'features', 'testimonials', 'call-to-action', 'footer']
  },
  {
    id: 'pricing',
    title: 'Pricing',
    what: 'Plans side by side and the questions people ask',
    blocks: ['navigation', 'pricing', 'questions', 'call-to-action', 'footer']
  },
  { id: 'sign-in', title: 'Sign in', what: 'A card to sign in, alone on the page', blocks: ['sign-in'] },
  { id: 'dashboard', title: 'Dashboard', what: 'An app screen with a menu, numbers and a list', blocks: ['dashboard'] },
  {
    id: 'blog',
    title: 'Blog',
    what: 'The latest posts, and one article',
    blocks: ['navigation', 'posts', 'article', 'footer']
  },
  {
    id: 'contact',
    title: 'Contact',
    what: 'A form to write to you, and the questions before it',
    blocks: ['navigation', 'contact', 'questions', 'footer']
  }
];

/** A page template by its id. */
export const sketchPageTemplate = (id: string): SketchPageTemplate | undefined =>
  SKETCH_PAGE_TEMPLATES.find(template => template.id === id);

/**
 * A page made from a template, as the operations that write it: the page at its width — as tall as its blocks, or the
 * width's own height when they are shorter — then each block stacked from the top, every name given by `newId`.
 */
export const sketchTemplateOperations = (
  template: SketchPageTemplate,
  page: { id: string; title: string; breakpoint: SketchPageWidth; width: number; height: number; x: number; y: number },
  space: Pick<SketchSpace, 'colors'>,
  newId: (prefix: string) => string
): SketchOperation[] => {
  const blocks = template.blocks.flatMap(id => {
    const entry = sketchBlock(id);

    return entry ? [buildSketchBlock(entry, page.width, space)] : [];
  });
  const tall = blocks.reduce((sum, block) => sum + block.height, 0);
  const operations: SketchOperation[] = [
    {
      op: 'addPage',
      id: page.id,
      title: page.title,
      breakpoint: page.breakpoint,
      width: page.width,
      height: Math.max(page.height, Math.round(tall)),
      x: page.x,
      y: page.y
    }
  ];
  let y = 0;
  for (const block of blocks) {
    operations.push(...blockOperations(block, { pageId: page.id, at: { x: 0, y } }, newId).operations);
    y += block.height;
  }

  return operations;
};
