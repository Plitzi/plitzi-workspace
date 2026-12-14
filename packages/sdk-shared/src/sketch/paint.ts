import type { SketchPaint } from './types';

const VALUE = /^(#[0-9a-f]{3,8}|(rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|color)\(.+\)|transparent|currentcolor)$/i;

/** Whether a paint is a value picked by hand rather than a token of the space named. */
export const isPaintValue = (paint: SketchPaint): boolean => VALUE.test(paint.trim());

/** A token's name as a sketch writes it: a letter first, then letters, digits, `-` and `_`. */
export const SKETCH_TOKEN_NAME = /^[a-z][a-z0-9_-]*$/i;
