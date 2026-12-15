import { SKETCH_BLOCKS, blockOperations, buildSketchBlock } from '@plitzi/sdk-authoring';
import { childrenOf } from '@plitzi/sdk-shared/sketch';

import { newSketchNodeId } from './ids';

import type { SketchBlockEntry, SketchSpace } from '@plitzi/sdk-authoring';
import type { SketchNode, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

/** How far apart two of a page's "+" are on the screen at least. */
export const BAND_GAPS_APART = 32;

/** How much of the page's width a layer spans to be one of its bands: a section of it, top to bottom. */
const BAND_SPAN = 0.9;

/**
 * A page's bands — what it holds straight on it, across its width, a section each (a top bar, a hero, a footer) — top
 * to bottom: where a block goes between two, and what one may be swapped for.
 */
export const bandsOf = (page: SketchPage): SketchNode[] =>
  childrenOf(page, page.id)
    .filter(node => isBand(page, node))
    .sort((a, b) => a.box.y - b.box.y);

/** Whether a node is one of the page's bands: a layer straight on it, across its width. */
export const isBand = (page: Pick<SketchPage, 'id' | 'width'>, node: SketchNode): boolean =>
  node.type === 'layer' && node.parentId === page.id && node.box.width >= page.width * BAND_SPAN;

/**
 * Where a block may go between bands: the top of the page, between each two, and under the last — each at least
 * `apart` from the one before it, so two never sit on each other: of two too close, the later — under a thin top bar,
 * where a section goes far more often than over it.
 */
export const bandGaps = (page: SketchPage, apart = 0): number[] => {
  const bands = bandsOf(page);
  if (bands.length === 0) {
    return [];
  }

  const gaps: number[] = [];
  for (const y of [0, ...bands.map(band => band.box.y + band.box.height)]) {
    const last = gaps.at(-1);
    if (y > page.height || y === last) {
      continue;
    }

    if (last !== undefined && y - last < apart) {
      gaps.pop();
    }

    gaps.push(y);
  }

  return gaps;
};

/** What sits on the page at `y` or under it moved down by `by` — the page made as much taller. */
const pushedDown = (page: SketchPage, y: number, by: number, leave: ReadonlySet<string>): SketchOperation[] => [
  ...(by === 0
    ? []
    : [{ op: 'updatePage' as const, pageId: page.id, height: Math.max(1, Math.round(page.height + by)) }]),
  ...childrenOf(page, page.id)
    .filter(node => !leave.has(node.id) && node.box.y >= y && by !== 0)
    .map((node): SketchOperation => ({ op: 'update', pageId: page.id, id: node.id, box: { y: node.box.y + by } }))
];

/**
 * A block of the library put between a page's bands at `y`: what is under it moved down to make room, the page as much
 * taller — nothing covered.
 */
export const blockInserted = (
  page: SketchPage,
  block: SketchBlockEntry,
  space: Pick<SketchSpace, 'colors'>,
  y: number
): { operations: SketchOperation[]; id: string } => {
  const built = buildSketchBlock(block, page.width, space);
  const top = Math.round(Math.max(0, Math.min(y, page.height)));
  const { operations, id } = blockOperations(built, { pageId: page.id, at: { x: 0, y: top } }, newSketchNodeId);

  return { id, operations: [...pushedDown(page, top, Math.ceil(built.height), new Set()), ...operations] };
};

/**
 * A band swapped for another block where it is: the band and what it holds let go of, the block in its place, and what
 * is under it moved up or down by what the two differ — so the page reads on as it did.
 */
export const bandSwapped = (
  page: SketchPage,
  bandId: string,
  block: SketchBlockEntry,
  space: Pick<SketchSpace, 'colors'>
): { operations: SketchOperation[]; id: string } | undefined => {
  const band = Object.hasOwn(page.nodes, bandId) ? page.nodes[bandId] : undefined;
  if (band?.parentId !== page.id) {
    return undefined;
  }

  const built = buildSketchBlock(block, page.width, space);
  const { operations, id } = blockOperations(
    built,
    { pageId: page.id, at: { x: band.box.x, y: band.box.y } },
    newSketchNodeId
  );
  const below = band.box.y + band.box.height;

  return {
    id,
    operations: [
      { op: 'delete', pageId: page.id, ids: [band.id] },
      ...pushedDown(page, below, Math.ceil(built.height) - band.box.height, new Set([band.id])),
      ...operations
    ]
  };
};

/**
 * The blocks a band may be swapped for, its own kind first: the section of the block whose band has its name (a hero
 * for a hero), then the rest of the library.
 */
export const swapsFor = (band: SketchNode, width: number, space: Pick<SketchSpace, 'colors'>): SketchBlockEntry[] => {
  const same = SKETCH_BLOCKS.find(block => buildSketchBlock(block, width, space).name === band.name);
  if (!same) {
    return [...SKETCH_BLOCKS];
  }

  return [
    ...SKETCH_BLOCKS.filter(block => block.section === same.section && block.id !== same.id),
    ...SKETCH_BLOCKS.filter(block => block.section !== same.section)
  ];
};
