import { describe, expect, it } from 'vitest';

import { dragTo, startDrag } from './drag';

import type { SketchObject, SketchPage } from '../model';

const object = (id: string, x: number, y: number): SketchObject => ({
  id,
  kind: 'shape',
  x,
  y,
  width: 100,
  height: 100,
  rotation: 0,
  z: 1,
  text: '',
  classes: '',
  look: {}
});

const page: SketchPage = {
  id: 'home',
  title: 'Home',
  x: 0,
  y: 0,
  width: 1000,
  height: 800,
  objects: [object('a', 100, 100), object('b', 400, 300), object('c', 700, 600)]
};

describe('a drag on a page', () => {
  it('moves what is selected together, by the pointer over the zoom', () => {
    const session = startDrag(page, ['a', 'b'], { x: 0, y: 0 }, 2, 'move');
    const { boxes } = dragTo(session, { x: 33, y: 47 }, true);

    expect(boxes.a).toMatchObject({ x: 117, y: 124 });
    expect(boxes.b).toMatchObject({ x: 417, y: 324 });
  });

  it('lines the group up with what stays still, unless ⌘ is held', () => {
    const session = startDrag(page, ['a'], { x: 0, y: 0 }, 1, 'move');

    // a's left edge, 100 + 597 = 697, is 3 from c's (700).
    expect(dragTo(session, { x: 597, y: 0 }, false).boxes.a.x).toBe(700);
    expect(dragTo(session, { x: 597, y: 0 }, true).boxes.a.x).toBe(697);
  });

  it('resizes the one object by the side its handle pulls, keeping its turn', () => {
    const turned = { ...page, objects: [{ ...object('a', 100, 100), rotation: 12 }] };
    const session = startDrag(turned, ['a'], { x: 0, y: 0 }, 1, 'resize', { x: 'start', y: 'end' });
    const { boxes } = dragTo(session, { x: 40, y: 50 }, true);

    expect(boxes.a).toEqual({ x: 140, y: 100, width: 60, height: 150, rotation: 12 });
  });
});
