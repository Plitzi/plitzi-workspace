import { sketchTextHeight } from '../measure';
import { object } from './spec';

import type { BlockObject } from './spec';
import type { SketchLook, SketchObjectKind } from '@plitzi/sdk-shared/sketch';

/** How tall and wide a link or a button is at least: what `sketch-small-control` holds them to. */
export const MIN_PRESS = 44;

/**
 * Words of a block `width` wide, as tall as they come out at their size — measured as the checks measure them, so a
 * block never puts down words said not to fit.
 */
export const words = (
  kind: Extract<SketchObjectKind, 'heading' | 'text' | 'link'>,
  text: string,
  width: number,
  look: SketchLook,
  name?: string
): BlockObject => {
  const height = sketchTextHeight({
    id: 'measured',
    parentId: 'measured',
    type: 'object',
    kind,
    text,
    box: { x: 0, y: 0, width, height: 1, rotation: 0 },
    z: 0,
    version: 0,
    look
  });

  // A link is pressed: never shorter than a finger needs, however short its words.
  const tall = kind === 'link' ? Math.max(MIN_PRESS, Math.ceil(height) + 4) : Math.ceil(height) + 4;

  return object(kind, width, tall, { text, look, ...(name === undefined ? {} : { name }) });
};
