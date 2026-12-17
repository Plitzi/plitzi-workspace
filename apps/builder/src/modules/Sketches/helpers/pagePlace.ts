import { sketchPageResized } from '@plitzi/sdk-authoring';

import type { Edges } from './snapping';
import type { SketchPage } from '@plitzi/sdk-shared/sketch';

/** Where a page sits on the sketch and how large it is, in page pixels. */
export type PagePlace = { x: number; y: number; width: number; height: number };

/** The smallest a page is resized to: a phone's narrowest screen is wider, and a page this short still reads as one. */
export const MIN_PAGE_SIZE = 120;

/**
 * A page resized by the sides `edges` pulls, moved `dx`/`dy` page pixels: an end side grows the page, a start side
 * moves its corner and keeps the far side where it was — held to `MIN_PAGE_SIZE` either way.
 */
export const resizedPage = (start: PagePlace, edges: Edges, dx: number, dy: number): PagePlace => {
  const width =
    edges.x === 'end'
      ? Math.max(MIN_PAGE_SIZE, start.width + dx)
      : edges.x === 'start'
        ? Math.max(MIN_PAGE_SIZE, start.width - dx)
        : start.width;
  const height =
    edges.y === 'end'
      ? Math.max(MIN_PAGE_SIZE, start.height + dy)
      : edges.y === 'start'
        ? Math.max(MIN_PAGE_SIZE, start.height - dy)
        : start.height;

  return {
    x: Math.round(edges.x === 'start' ? start.x + start.width - width : start.x),
    y: Math.round(edges.y === 'start' ? start.y + start.height - height : start.y),
    width: Math.round(width),
    height: Math.round(height)
  };
};

/**
 * A page as it is drawn while its handles resize it to `place`: what it holds where letting it go keeps it
 * (`sketchPageResized`, what `updatePage` reads). The page itself while it is only moved.
 */
export const pageWhileResized = (page: SketchPage, place: PagePlace | undefined): SketchPage =>
  place ? sketchPageResized(page, place) : page;
