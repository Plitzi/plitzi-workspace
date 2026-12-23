import type { SketchPaint } from './types';

const VALUE = /^(#[0-9a-f]{3,8}|(rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|color)\(.+\)|transparent|currentcolor)$/i;

/** Whether a paint is a value picked by hand rather than a token of the space named. */
export const isPaintValue = (paint: SketchPaint): boolean => VALUE.test(paint.trim());
