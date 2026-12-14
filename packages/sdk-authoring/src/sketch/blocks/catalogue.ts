import { INTERFACE_BLOCKS } from './interface';
import { MARKETING_BLOCKS } from './marketing';
import { sketchBlockPalette } from './palette';
import { USE_BLOCKS } from './screens';
import { SKETCH_BLOCK_SECTIONS } from './types';

import type { BlockLayer } from './spec';
import type { SketchBlockEntry } from './types';
import type { SketchSpace } from '../space';

/** Every block of the library, in its sections' order. */
export const SKETCH_BLOCKS: readonly SketchBlockEntry[] = [
  ...MARKETING_BLOCKS,
  ...USE_BLOCKS,
  ...INTERFACE_BLOCKS
].sort((a, b) => SKETCH_BLOCK_SECTIONS.indexOf(a.section) - SKETCH_BLOCK_SECTIONS.indexOf(b.section));

/** A block of the library by its id. */
export const sketchBlock = (id: string): SketchBlockEntry | undefined => SKETCH_BLOCKS.find(block => block.id === id);

/** A block laid out for a page `width` wide, painted with the space's tokens. */
export const buildSketchBlock = (
  block: SketchBlockEntry,
  width: number,
  space: Pick<SketchSpace, 'colors'>
): BlockLayer => block.build({ width, palette: sketchBlockPalette(space) });
