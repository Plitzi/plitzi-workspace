import type { SketchBlockPalette } from './palette';
import type { BlockLayer } from './spec';

/** Where a block is put: the width it spans, and the space's tokens it paints with. */
export type SketchBlockContext = { width: number; palette: SketchBlockPalette };

/** The library's sections, in the order it lists them. */
export const SKETCH_BLOCK_SECTIONS = [
  'Navigation',
  'Heroes',
  'Features',
  'Social proof',
  'Pricing',
  'Questions',
  'Calls to action',
  'Forms',
  'Content',
  'App',
  'Footers'
] as const;

export type SketchBlockSection = (typeof SKETCH_BLOCK_SECTIONS)[number];

/** A block of the library: what it is called and for, its section, and how it is laid out at a width. */
export type SketchBlockEntry = {
  id: string;
  title: string;
  /** What it is for, as the library says it — and what a search finds it by. */
  what: string;
  section: SketchBlockSection;
  build: (context: SketchBlockContext) => BlockLayer;
};
