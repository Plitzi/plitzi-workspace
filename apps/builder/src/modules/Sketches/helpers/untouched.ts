import type { SketchPage } from '@plitzi/sdk-shared/sketch';

/** How long a page goes untouched before the sketch offers to clear it: three months. */
export const UNTOUCHED_MS = 90 * 24 * 60 * 60 * 1000;

/** The pages of a sketch nobody has changed in `UNTOUCHED_MS`, oldest first. */
export const untouchedPagesOf = (pages: readonly SketchPage[], now: number): SketchPage[] =>
  pages.filter(page => now - page.updatedAt > UNTOUCHED_MS).sort((a, b) => a.updatedAt - b.updatedAt);
