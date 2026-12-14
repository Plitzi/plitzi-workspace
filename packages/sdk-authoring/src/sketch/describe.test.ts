import { describe, expect, it } from 'vitest';

import { describeSketch, describeSketchPage } from './describe';
import { layer, object, page, sketch } from './tests/fixtures';

describe('a sketch in lines', () => {
  it('reads a page nested as its layers are, each line with what it is made of', () => {
    const lines = describeSketchPage(
      page(
        [
          layer('hero', { name: 'hero', box: { x: 0, y: 0, width: 1440, height: 640, rotation: 0 } }),
          object('h1', {
            parentId: 'hero',
            kind: 'heading',
            text: 'Simple pricing',
            look: { font: 'display', fontSize: 64, fontWeight: 700, color: 'surface' },
            z: 2
          }),
          object('tag', {
            parentId: 'hero',
            text: 'New',
            look: { fill: 'primary', radius: 16 },
            box: { x: 700, y: 170, width: 80, height: 32, rotation: -6 },
            z: 3,
            intents: { 'sketch-covered': 'overlaps h1 on purpose' }
          }),
          object('cta', {
            kind: 'button',
            text: 'Start',
            linkTo: 'p9',
            box: { x: 120, y: 700, width: 200, height: 48, rotation: 0 },
            z: 2
          })
        ],
        { tries: { primary: '#1e3a8a' } }
      ),
      { p9: 'Checkout' }
    );

    expect(lines).toBe(
      [
        'page home "Home" 1440×900 at (0, 0), desktop; tries: primary #1e3a8a',
        '- hero layer "hero" at (0, 0) 1440×640 [free; z 1; v1]',
        '  - h1 heading "Simple pricing" at (100, 100) 400×60 [colour surface; font display 64 bold; z 2; v1]',
        '  - tag text "New" at (700, 170) 80×32 [fill primary; radius 16; turned -6°; z 3; v1; intent sketch-covered: overlaps h1 on purpose]',
        '- cta button "Start" at (120, 700) 200×48 [z 2; v1; goes to p9 "Checkout"]'
      ].join('\n')
    );
  });

  it('reads a sketch: its pages, flows and notes', () => {
    const lines = describeSketch(
      sketch(['home'], {
        flows: [{ id: 'f1', name: 'Main', startPageId: 'home', pageIds: ['home'] }],
        notes: [{ id: 'n1', text: 'Three takes', x: 0, y: -200, width: 300, height: 80, z: 1 }]
      }),
      { home: page([object('t')]) }
    );

    expect(lines.split('\n')).toEqual([
      'sketch s1 "Ideas" — 1 page, 1 flow',
      '- page home "Home" at (0, 0) 1440×900, 1 layers and objects',
      '- flow f1 "Main": home (starts at home)',
      '- note n1 "Three takes" at (0, -200) 300×80'
    ]);
  });
});
