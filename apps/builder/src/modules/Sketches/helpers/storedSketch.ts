import { SKETCH_OBJECT_KINDS } from '../model';

import type { Sketch, SketchLook, SketchObject, SketchPage } from '../model';

/**
 * A sketch read back from where the browser kept it — while this step keeps it there, before the platform stores it —
 * checked whole against its type: what fails is not drawn half, it is said and set aside (undefined).
 */
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

const isKind = (value: unknown): value is SketchObject['kind'] => SKETCH_OBJECT_KINDS.some(kind => kind === value);

const lookOf = (value: unknown): SketchLook | undefined => {
  if (!isRecord(value)) {
    return undefined;
  }

  const { fill, color, fontSize, radius } = value;
  if (
    (fill !== undefined && typeof fill !== 'string') ||
    (color !== undefined && typeof color !== 'string') ||
    (fontSize !== undefined && !isNumber(fontSize)) ||
    (radius !== undefined && !isNumber(radius))
  ) {
    return undefined;
  }

  return { fill, color, fontSize, radius };
};

const objectOf = (value: unknown): SketchObject | undefined => {
  if (!isRecord(value)) {
    return undefined;
  }

  const { id, kind, x, y, width, height, rotation, z, text, classes } = value;
  const look = lookOf(value.look);
  if (
    typeof id !== 'string' ||
    !isKind(kind) ||
    !isNumber(x) ||
    !isNumber(y) ||
    !isNumber(width) ||
    !isNumber(height) ||
    !isNumber(rotation) ||
    !isNumber(z) ||
    typeof text !== 'string' ||
    typeof classes !== 'string' ||
    !look
  ) {
    return undefined;
  }

  return { id, kind, x, y, width, height, rotation, z, text, classes, look };
};

const pageOf = (value: unknown): SketchPage | undefined => {
  if (!isRecord(value) || !Array.isArray(value.objects)) {
    return undefined;
  }

  const { id, title, x, y, width, height } = value;
  const objects = value.objects.map(objectOf);
  if (
    typeof id !== 'string' ||
    typeof title !== 'string' ||
    !isNumber(x) ||
    !isNumber(y) ||
    !isNumber(width) ||
    !isNumber(height) ||
    objects.some(object => object === undefined)
  ) {
    return undefined;
  }

  return { id, title, x, y, width, height, objects: objects.filter(object => object !== undefined) };
};

export const parseSketch = (value: unknown): Sketch | undefined => {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.title !== 'string' ||
    !Array.isArray(value.pages)
  ) {
    return undefined;
  }

  const pages = value.pages.map(pageOf);
  if (pages.some(page => page === undefined)) {
    return undefined;
  }

  return { id: value.id, title: value.title, pages: pages.filter(page => page !== undefined) };
};

/** Where this browser keeps a space's sketch, by the space's permanent address. */
export const storageKeyOf = (space: string): string => `builder-state.sketch.${space}`;
