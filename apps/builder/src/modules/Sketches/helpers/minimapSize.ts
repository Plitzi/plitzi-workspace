/**
 * How big the minimap draws, by how wide the sketch shows: whole on a wide window, smaller on a narrower one — it
 * keeps a corner of the sketch, and on a small window that corner is a larger part of what is left to work on.
 */
export const MINIMAP_SIZES = [
  { from: 1000, width: 220, height: 140 },
  { from: 760, width: 180, height: 114 },
  { from: 0, width: 148, height: 94 }
] as const;

export const minimapSizeOf = (sketchWidth: number): { width: number; height: number } => {
  const fits = MINIMAP_SIZES.find(each => sketchWidth >= each.from) ?? MINIMAP_SIZES[MINIMAP_SIZES.length - 1];

  return { width: fits.width, height: fits.height };
};
