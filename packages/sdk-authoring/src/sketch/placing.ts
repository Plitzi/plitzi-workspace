import { SKETCH_LIMITS, pageFootprint } from '@plitzi/sdk-shared/sketch';

import { SKETCH_PAGE_GAP } from './operations/defaults';

import type { Sketch, SketchOperation, SketchPage, SketchPageSource } from '@plitzi/sdk-shared/sketch';

type Box = { x: number; y: number; width: number; height: number };

type Placing = {
  sketch: Pick<Sketch, 'pageIds' | 'notes' | 'references'>;
  pages: Readonly<Record<string, SketchPage>>;
};

/** How far the sketch reaches from its middle, each way. */
const REACH = SKETCH_LIMITS.surface / 2;

const overlap = (a: Box, b: Box): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** Every page of the sketch but `leaving`, by what it takes of it. */
const pagesTaken = ({ sketch, pages }: Placing, leaving?: string): { page: SketchPage; box: Box }[] =>
  sketch.pageIds.flatMap(id =>
    id !== leaving && Object.hasOwn(pages, id) ? [{ page: pages[id], box: pageFootprint(pages[id]) }] : []
  );

/**
 * Where a page goes clear of everything on the sketch — every page with what is drawn around it, every note and
 * reference — right of it all on the last page's row, or below it all once the row reaches the sketch's edge; its own
 * surroundings, for a part of a space's page, clear too. `leaving` is a page being moved: not in its own way.
 */
export const sketchClearSpot = (
  placing: Placing,
  size: { width: number; height: number },
  source: SketchPageSource = { kind: 'empty' },
  leaving?: string
): { x: number; y: number } => {
  // How far the page sits inside what it takes: the rest of its space page drawn left of it and above it.
  const inset = source.kind === 'space-part' ? { x: source.x, y: source.y } : { x: 0, y: 0 };
  const pages = pagesTaken(placing, leaving);
  const taken: Box[] = [...pages.map(each => each.box), ...placing.sketch.notes, ...placing.sketch.references];
  if (taken.length === 0) {
    return inset;
  }

  const last = pages.at(-1)?.box ?? taken[0];
  const right = Math.max(...taken.map(box => box.x + box.width));
  const wide = source.kind === 'space-part' ? Math.max(source.pageWidth, inset.x + size.width) : size.width;
  if (right + SKETCH_PAGE_GAP + wide <= REACH) {
    return { x: right + SKETCH_PAGE_GAP + inset.x, y: last.y + inset.y };
  }

  return {
    x: Math.min(...taken.map(box => box.x)) + inset.x,
    y: Math.max(...taken.map(box => box.y + box.height)) + SKETCH_PAGE_GAP + inset.y
  };
};

/** The other pages a page sits on, by what each takes of the sketch — a part's page drawn around it included. */
export const sketchPageOverlaps = (placing: Placing, pageId: string): SketchPage[] => {
  const page = Object.hasOwn(placing.pages, pageId) ? placing.pages[pageId] : undefined;
  if (!page) {
    return [];
  }

  const own = pageFootprint(page);

  return pagesTaken(placing, pageId)
    .filter(each => overlap(own, each.box))
    .map(each => each.page);
};

/** How wide a row of the tidied sketch runs before the next starts: four desktop pages and their gaps. */
const TIDY_ROW = 4 * 1440 + 3 * SKETCH_PAGE_GAP;

/**
 * The sketch tidied: its pages in their order — each with what is drawn around it — then its notes and references,
 * laid left to right in rows that wrap past about four desktop pages, the same gap between all, nothing on anything.
 * Answered as the moves it takes, only of what moves: one change, undone as one.
 */
export const sketchTidy = (placing: Placing): SketchOperation[] => {
  const items = [
    ...pagesTaken(placing).map(({ page, box }) => ({ kind: 'page' as const, id: page.id, at: page, box })),
    ...placing.sketch.notes.map(note => ({ kind: 'note' as const, id: note.id, at: note, box: note })),
    ...placing.sketch.references.map(reference => ({
      kind: 'reference' as const,
      id: reference.id,
      at: reference,
      box: reference
    }))
  ];
  const row = Math.max(TIDY_ROW, ...items.map(item => item.box.width));
  const operations: SketchOperation[] = [];
  let x = 0;
  let y = 0;
  let tallest = 0;
  for (const { kind, id, at, box } of items) {
    if (x > 0 && x + box.width > row) {
      x = 0;
      y += tallest + SKETCH_PAGE_GAP;
      tallest = 0;
    }

    // Where the item sits inside what it takes: a part's page around it starts left of it and above it.
    const to = { x: Math.round(x + at.x - box.x), y: Math.round(y + at.y - box.y) };
    if (to.x !== at.x || to.y !== at.y) {
      operations.push(
        kind === 'page'
          ? { op: 'updatePage', pageId: id, ...to }
          : kind === 'note'
            ? { op: 'updateNote', id, ...to }
            : { op: 'updateReference', id, ...to }
      );
    }

    x += box.width + SKETCH_PAGE_GAP;
    tallest = Math.max(tallest, box.height);
  }

  return operations;
};
