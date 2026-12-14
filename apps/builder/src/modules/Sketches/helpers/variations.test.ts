import { describe, expect, it } from 'vitest';

import { takeTitle, turnHue, variationOf } from './variations';

import type { SketchNode, SketchPage } from '@plitzi/sdk-shared/sketch';

const author = { userId: 1, name: 'ana' };

const node = (id: string, parentId: string, x: number, z: number, extra: Partial<SketchNode> = {}): SketchNode =>
  ({
    id,
    parentId,
    type: 'object',
    kind: 'button',
    box: { x, y: 0, width: 100, height: 48, rotation: 0 },
    z,
    version: 1,
    look: {},
    ...extra
  }) as SketchNode;

const page = (nodes: SketchNode[]): SketchPage => ({
  id: 'home',
  sketchId: 's1',
  title: 'Home',
  x: 0,
  y: 0,
  width: 1000,
  height: 800,
  breakpoint: 'desktop',
  source: { kind: 'empty' },
  tries: {},
  nodes: Object.fromEntries(nodes.map(each => [each.id, each])),
  createdBy: author,
  createdAt: 1,
  updatedBy: author,
  updatedAt: 1
});

const space = { colors: { primary: '#ff0000', background: '#ffffff', foreground: '#111111' } };

describe('another take on a page', () => {
  it('turns a hex colour around the wheel, as light and as strong', () => {
    expect(turnHue('#ff0000', 120)).toBe('#00ff00');
    expect(turnHue('#f00', 240)).toBe('#0000ff');
    expect(turnHue('oklch(0.6 0.2 30)', 90)).toBeUndefined();
  });

  it('tries its main colour in another hue, and its ground and words swapped, on a copy', () => {
    const colour = variationOf(page([]), 'colour', space);
    const inverted = variationOf(page([]), 'inverted', space);

    const triedColour = colour.ok ? colour.operations.find(operation => operation.op === 'updatePage') : undefined;

    expect(triedColour?.op === 'updatePage' ? triedColour.tries?.primary : undefined).toMatch(/^#[0-9a-f]{6}$/);
    // Light ↔ dark switches the page itself, never a copy — and again switches it back.
    expect(inverted.ok && inverted.id).toBe('home');
    expect(inverted.ok && inverted.operations).toEqual([
      { op: 'updatePage', pageId: 'home', tries: { background: '#111111', foreground: '#ffffff' } }
    ]);
    const switched = { ...page([]), tries: { background: '#111111', foreground: '#ffffff' } };
    const back = variationOf(switched, 'inverted', space);
    expect(back.ok && back.operations).toEqual([
      { op: 'updatePage', pageId: 'home', tries: { background: null, foreground: null } }
    ]);
  });

  it('names a copy after the page, never after an earlier take, numbered when taken', () => {
    expect(takeTitle('Home', 'Another colour', [])).toBe('Home — another colour');
    expect(takeTitle('Home — another colour', 'Another colour', ['Home — another colour'])).toBe(
      'Home — another colour 2'
    );
    expect(takeTitle('Home — mirrored 2', 'Mirrored', [])).toBe('Home — mirrored');
  });

  it('says why it cannot, where the space has nothing to do it with', () => {
    const none = variationOf(page([]), 'colour', { colors: {} });

    expect(none.ok ? '' : none.reason).toContain('no main colour token');
  });

  it('mirrors what is placed freely from the other side, and turns a row round', () => {
    const made = variationOf(
      page([
        node('left', 'home', 100, 1),
        node('row', 'home', 0, 2, {
          type: 'layer',
          arrangement: { mode: 'row', gap: 8, padding: 0, align: 'center' },
          box: { x: 0, y: 100, width: 300, height: 48, rotation: 0 }
        }),
        node('first', 'row', 0, 1),
        node('second', 'row', 0, 2)
      ]),
      'mirrored',
      space
    );
    const put = made.ok ? made.operations.find(operation => operation.op === 'put') : undefined;
    // Copies in the order of what they copy: left, the row, its first and its second.
    const [left, , first, second] = put?.op === 'put' ? put.nodes : [];

    expect(left.box.x).toBe(800);
    expect([first.z, second.z]).toEqual([2, 1]);
  });
});
