import { describe, expect, it } from 'vitest';

import { lintSketch, lintSketchPage } from './lint';
import { layer, object, page, sketch, space } from './tests/fixtures';

import type { SketchNode } from '@plitzi/sdk-shared/sketch';

const codesOf = (nodes: SketchNode[], pageIds = ['home', 'about']) =>
  lintSketchPage(page(nodes), sketch(pageIds), space, new Set(['pic1'])).map(problem => problem.code);

describe('what a sketch page is made of', () => {
  it('sketch-parent: a node held by no layer of its page, or inside itself', () => {
    expect(codesOf([object('t', { parentId: 'nowhere' })])).toContain('sketch-parent');
    expect(codesOf([layer('a', { parentId: 'b' }), layer('b', { parentId: 'a' })])).toContain('sketch-parent');
  });

  it('sketch-size: a box with no size', () => {
    expect(codesOf([object('t', { box: { x: 0, y: 0, width: 0, height: 20, rotation: 0 } })])).toContain('sketch-size');
  });

  it('sketch-limit: words past what an object holds', () => {
    expect(codesOf([object('t', { text: 'x'.repeat(6000) })])).toContain('sketch-limit');
  });

  it('sketch-token: a colour, font or shadow the space does not have', () => {
    expect(codesOf([object('t', { look: { color: 'primry' } })])).toContain('sketch-token');
    expect(codesOf([object('t', { look: { font: 'Comic' } })])).toContain('sketch-token');
    expect(codesOf([object('t', { look: { shadow: 'hard' } })])).toContain('sketch-token');
    expect(
      codesOf([object('t', { look: { color: 'primary', fill: '#fff', shadow: '0 1px 2px #000', font: 'serif' } })])
    ).not.toContain('sketch-token');
  });

  it('sketch-class: a class the space does not have', () => {
    expect(codesOf([object('t', { classes: ['hero-titel'] })])).toContain('sketch-class');
  });

  it('sketch-component: a component the space lacks, or a prop it does not declare', () => {
    expect(
      codesOf([object('c', { kind: 'component', text: undefined, component: { id: 'Nope', props: {} } })])
    ).toContain('sketch-component');
    expect(
      codesOf([
        object('c', { kind: 'component', text: undefined, component: { id: 'PlanCard', props: { colour: 'red' } } })
      ])
    ).toContain('sketch-component');
  });

  it('sketch-picture: a picture the sketch does not keep', () => {
    expect(
      codesOf([
        object('i', {
          kind: 'image',
          text: undefined,
          alt: 'A',
          picture: { id: 'gone', width: 10, height: 10, preview: '' }
        })
      ])
    ).toContain('sketch-picture');
  });

  it('sketch-link: a link to a page outside the sketch', () => {
    expect(codesOf([object('b', { kind: 'button', linkTo: 'elsewhere' })])).toContain('sketch-link');
    expect(codesOf([object('b', { kind: 'button', text: 'Go', linkTo: 'about' })])).not.toContain('sketch-link');
  });

  it('sketch-arranged-position: a place of its own in a column', () => {
    const column = layer('list', { arrangement: { mode: 'column', gap: 8, padding: 0, align: 'start' } });

    expect(codesOf([column, object('t', { parentId: 'list' })])).toContain('sketch-arranged-position');
  });

  it('sketch-data: words bound to data', () => {
    expect(codesOf([object('t', { text: 'Hi {{ user.name }}' })])).toContain('sketch-data');
  });

  it('sketch-field: a field its kind does not carry', () => {
    expect(codesOf([object('t', { placeholder: 'Type' })])).toContain('sketch-field');
  });
});

describe('how a sketch page reads', () => {
  it('sketch-text-overflow: words that do not fit their box', () => {
    const narrow = { x: 0, y: 0, width: 120, height: 24, rotation: 0 };
    const words = 'A sentence long enough to need several lines in a box this narrow';

    expect(codesOf([object('t', { text: words, box: narrow, look: { fontSize: 16 } })])).toContain(
      'sketch-text-overflow'
    );
    // Sized by the space's classes, which a server does not lay out: not guessed at.
    expect(codesOf([object('t', { text: words, box: narrow })])).not.toContain('sketch-text-overflow');
  });

  it('sketch-covered: words under another object', () => {
    expect(codesOf([object('t', { z: 1 }), object('cover', { kind: 'shape', text: undefined, z: 2 })])).toContain(
      'sketch-covered'
    );
  });

  it('sketch-outside: an object reaching past its page', () => {
    expect(codesOf([object('t', { box: { x: 1300, y: 0, width: 400, height: 60, rotation: 0 } })])).toContain(
      'sketch-outside'
    );
  });

  it('sketch-small-control: a button too small to press', () => {
    expect(
      codesOf([object('b', { kind: 'button', text: 'Go', box: { x: 0, y: 0, width: 80, height: 30, rotation: 0 } })])
    ).toContain('sketch-small-control');
  });

  it('sketch-no-words: a button saying nothing, an image with no words', () => {
    expect(codesOf([object('b', { kind: 'button', text: '' })])).toContain('sketch-no-words');
    expect(codesOf([object('i', { kind: 'image', text: undefined })])).toContain('sketch-no-words');
  });

  it('sketch-contrast: words too faint on what is behind them', () => {
    expect(codesOf([object('t', { look: { color: '#dddddd', fill: '#ffffff' } })])).toContain('sketch-contrast');
    // A wireframe is drawn in greys, not in its looks: how they read is for when it is a design.
    expect(
      lintSketchPage(
        page([object('t', { look: { color: '#dddddd', fill: '#ffffff' } })], { fidelity: 'wireframe' }),
        sketch(['home']),
        space,
        new Set()
      ).map(problem => problem.code)
    ).not.toContain('sketch-contrast');
    expect(codesOf([object('t', { look: { color: 'ink', fill: 'surface' } })])).not.toContain('sketch-contrast');
  });

  it('sketch-blurred: a picture shown larger than it was kept', () => {
    expect(
      codesOf([
        object('i', {
          kind: 'image',
          text: undefined,
          alt: 'Team',
          picture: { id: 'pic1', width: 200, height: 100, preview: '' }
        })
      ])
    ).toContain('sketch-blurred');
  });

  it('sketch-not-token: a colour picked by hand that is all but a token', () => {
    expect(codesOf([object('t', { look: { color: '#1e3a8b' } })])).toContain('sketch-not-token');
  });

  it('passes a check an object says it breaks on purpose, and says so', () => {
    const problems = lintSketchPage(
      page([
        object('t', {
          box: { x: 1300, y: 0, width: 400, height: 60, rotation: 0 },
          intents: { 'sketch-outside': 'bleeds off' }
        })
      ]),
      sketch(),
      space,
      new Set()
    );

    expect(problems).toContainEqual(expect.objectContaining({ code: 'sketch-outside', intended: 'bleeds off' }));
  });
});

describe('how a sketch page will convert', () => {
  it('sketch-positioned: a free layer whose things overlap — side by side is a row that stacks, and fine', () => {
    const hero = layer('hero');

    expect(
      codesOf([
        hero,
        object('a', { parentId: 'hero', box: { x: 0, y: 0, width: 300, height: 60, rotation: 0 } }),
        object('b', { parentId: 'hero', box: { x: 200, y: 20, width: 300, height: 60, rotation: 0 } })
      ])
    ).toContain('sketch-positioned');
    expect(
      codesOf([
        hero,
        object('a', { parentId: 'hero', box: { x: 0, y: 0, width: 300, height: 60, rotation: 0 } }),
        object('b', { parentId: 'hero', box: { x: 400, y: 0, width: 300, height: 60, rotation: 0 } })
      ])
    ).not.toContain('sketch-positioned');
  });
});

describe('a sketch’s own parts', () => {
  it('sketch-page-unknown: a page it lists and does not keep', () => {
    expect(lintSketch(sketch(['home', 'lost']), new Set(['home']), new Set()).map(problem => problem.code)).toContain(
      'sketch-page-unknown'
    );
  });
});
