import type { SketchObject } from './types';

/**
 * How an object lays its words out in its box, beyond its look — what drawing a sketch and converting it both write:
 * a link's words down the middle of its box, as a button's are, and across it as its alignment says. A link is at
 * least as tall as a finger (`sketch-small-control`), and its words left on its top read as a mistake. A heading's or a
 * text's words start at the top of their box, as a design tool's do.
 */
export const sketchWordsCss = (object: Pick<SketchObject, 'kind' | 'look'>): Record<string, string> =>
  object.kind === 'link'
    ? {
        display: 'inline-flex',
        'align-items': 'center',
        'justify-content':
          object.look.textAlign === 'center' ? 'center' : object.look.textAlign === 'end' ? 'flex-end' : 'flex-start'
      }
    : {};
