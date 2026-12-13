import { DESKTOP, PLACEHOLDER_FILL, newId } from './sketchState';

import type { Sketch, SketchObject, SketchObjectKind, SketchPage } from '../model';

const object = (
  kind: SketchObjectKind,
  box: Pick<SketchObject, 'x' | 'y' | 'width' | 'height'>,
  text: string,
  look: SketchObject['look'] = {},
  z = 1
): SketchObject => ({ id: newId(kind), kind, ...box, rotation: 0, z, text, classes: '', look });

/** What a new sketch opens with: one page roughed in, so the first thing to do is move something. */
export const starterSketch = (): Sketch => {
  const page: SketchPage = {
    id: newId('page'),
    title: 'Home',
    x: 0,
    y: 0,
    width: DESKTOP.width,
    height: 900,
    objects: [
      object('shape', { x: 0, y: 0, width: 1440, height: 640 }, '', { fill: PLACEHOLDER_FILL }, 0),
      object('heading', { x: 120, y: 180, width: 640, height: 140 }, 'An idea worth a page of its own', {
        fontSize: 56
      }),
      object(
        'text',
        { x: 120, y: 344, width: 520, height: 64 },
        'Drag anything, pull its corners, line it up with the guides. Nothing here touches the space.',
        { fontSize: 18 }
      ),
      object('button', { x: 120, y: 440, width: 180, height: 48 }, 'Get started'),
      object('image', { x: 840, y: 120, width: 480, height: 400 }, '', { fill: PLACEHOLDER_FILL, radius: 24 })
    ]
  };

  return { id: newId('sketch'), title: 'Sketch', pages: [page] };
};

const STRESS_KINDS: readonly SketchObjectKind[] = ['shape', 'heading', 'text', 'button', 'image'];

/**
 * `count` objects in a grid over a page, every kind in turn: what the prototype measures the editor with (RFC 0022
 * asks whether a page of ~200 real elements still pans, zooms and drags smoothly).
 */
export const stressObjects = (page: SketchPage, count: number): SketchObject[] => {
  const columns = Math.ceil(Math.sqrt(count * (page.width / page.height)));
  const rows = Math.ceil(count / columns);
  const cellWidth = page.width / columns;
  const cellHeight = page.height / rows;

  return Array.from({ length: count }, (_, index) => {
    const kind = STRESS_KINDS[index % STRESS_KINDS.length];
    const column = index % columns;
    const row = Math.floor(index / columns);
    const box = {
      x: Math.round(column * cellWidth + 4),
      y: Math.round(row * cellHeight + 4),
      width: Math.round(cellWidth - 8),
      height: Math.round(cellHeight - 8)
    };

    return object(kind, box, kind === 'button' ? 'Button' : kind === 'heading' ? 'Title' : 'Some words', {
      fill: kind === 'shape' || kind === 'image' ? PLACEHOLDER_FILL : undefined
    });
  });
};
