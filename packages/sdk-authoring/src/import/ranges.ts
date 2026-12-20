import type { DisplayMode } from '@plitzi/sdk-shared';

/** The narrower ranges of a Plitzi style, by the viewport widths a measurement read at falls in. */
export const RANGES: { mode: Exclude<DisplayMode, 'desktop'>; below: number; from: number }[] = [
  { mode: 'tablet', from: 768, below: 1024 },
  { mode: 'mobile', from: 0, below: 768 }
];

/** For each narrower range, the widest of the measured widths inside it — none when no width fell there. */
export const widestIn = <T extends { width: number }>(
  measured: readonly T[],
  widest: T
): Map<Exclude<DisplayMode, 'desktop'>, T> =>
  new Map(
    RANGES.flatMap(range => {
      const found = measured
        .filter(candidate => candidate.width >= range.from && candidate.width < range.below)
        .toSorted((a, b) => b.width - a.width)
        .at(0);

      return found && found !== widest ? [[range.mode, found] as const] : [];
    })
  );
