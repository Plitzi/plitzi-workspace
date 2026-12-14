import type { SketchObjectKind } from '@plitzi/sdk-shared/sketch';

/** A kind's size when it is added with none: what it usually is on a desktop page. */
export const SKETCH_KIND_SIZES: Readonly<Record<SketchObjectKind, { width: number; height: number }>> = {
  heading: { width: 560, height: 56 },
  text: { width: 480, height: 48 },
  button: { width: 180, height: 48 },
  link: { width: 160, height: 44 },
  image: { width: 480, height: 320 },
  icon: { width: 48, height: 48 },
  input: { width: 320, height: 48 },
  shape: { width: 320, height: 200 },
  component: { width: 384, height: 320 }
};

/** A layer's size when it is made with none and holds nothing yet. */
export const SKETCH_LAYER_SIZE = { width: 1200, height: 400 } as const;

/** A page's size when it is made with none: a desktop's. */
export const SKETCH_PAGE_SIZE = { width: 1440, height: 1200 } as const;

/** A new page's size at each width: a desktop's, a tablet's and a phone's screen, as the space's breakpoints read them. */
export const SKETCH_PAGE_SIZES = {
  desktop: SKETCH_PAGE_SIZE,
  tablet: { width: 768, height: 1024 },
  phone: { width: 390, height: 844 }
} as const;

/** How far apart pages are laid on a sketch, side by side. */
export const SKETCH_PAGE_GAP = 160;

/** How far apart something is put beside another when no gap is said. */
export const SKETCH_GAP = 24;

/** A note's size when it is made with none. */
export const SKETCH_NOTE_SIZE = { width: 360, height: 120 } as const;
