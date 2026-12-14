/**
 * What a sketch itself holds, the same on every plan — a bounded surface, what fits fits. How many sketches a space
 * holds and how much of pictures they keep grow with the plan, and are the deployment's (`SketchAllowance`).
 */
export const SKETCH_LIMITS = {
  /** The surface, each way, in CSS pixels: about thirty desktop pages side by side and fifteen rows of them. */
  surface: 50_000,
  /** Layers and objects on one page. */
  nodesPerPage: 2_000,
  /** Pages on one sketch. */
  pagesPerSketch: 200,
  /** One picture as kept (WebP, at twice its shown size). */
  pictureBytes: 1024 * 1024,
  /** A picture's preview, inline in its object: a few hundred bytes of base64. */
  previewChars: 1_500,
  /** A page's, a sketch's, a note's words. */
  titleChars: 120,
  textChars: 5_000,
  /** How deep layers nest in a page. */
  depth: 12,
  /** Blocks kept on one sketch, and the layers and objects of one. */
  blocksPerSketch: 100,
  nodesPerBlock: 500
} as const;

/** How many sketches a space holds and how many bytes of pictures they keep between them: the plan's. */
export type SketchAllowance = { sketches: number; pictureBytes: number };

/** What a space uses of its allowance. */
export type SketchUsage = { sketches: number; pictureBytes: number };
