import { describe, expect, it } from 'vitest';

import { pageSchemaOf, paintCss } from './pageSchema';

import type { SketchNode, SketchPage } from '@plitzi/sdk-shared/sketch';

const author = { userId: 1, name: 'ana' };

const page = (nodes: SketchNode[], tries: Record<string, string> = {}): SketchPage => ({
  id: 'pricing',
  sketchId: 's1',
  title: 'Pricing',
  x: 0,
  y: 0,
  width: 1440,
  height: 900,
  breakpoint: 'desktop',
  source: { kind: 'empty' },
  tries,
  nodes: Object.fromEntries(nodes.map(node => [node.id, node])),
  createdBy: author,
  createdAt: 1,
  updatedBy: author,
  updatedAt: 1
});

const defaultsOf = (type: string) =>
  type === 'heading' ? { label: 'Heading', attributes: { content: 'Heading', subType: 'h1' } } : undefined;

describe('a sketch page as the space’s elements', () => {
  it('draws each layer and object as an element, where the page places it and in the order it is drawn', () => {
    const { flat, css } = pageSchemaOf(
      page([
        {
          id: 'hero',
          parentId: 'pricing',
          type: 'layer',
          arrangement: { mode: 'free' },
          box: { x: 100, y: 50, width: 800, height: 400, rotation: 0 },
          z: 1,
          version: 1,
          look: { fill: 'primary' }
        },
        {
          id: 'title',
          parentId: 'hero',
          type: 'object',
          kind: 'heading',
          text: 'Simple pricing',
          box: { x: 20, y: 30, width: 300, height: 60, rotation: -6 },
          z: 1,
          version: 1,
          look: { color: '#fff' }
        },
        {
          id: 'cta',
          parentId: 'pricing',
          type: 'object',
          kind: 'component',
          component: { id: 'PlanCard', props: { plan: 'Team' } },
          box: { x: 0, y: 500, width: 300, height: 200, rotation: 0 },
          z: 2,
          version: 1,
          look: {}
        }
      ]),
      defaultsOf
    );

    expect(flat.pricing.definition.items).toEqual(['hero', 'title', 'cta']);
    expect(flat.title).toMatchObject({
      attributes: { content: 'Simple pricing', subType: 'h2' },
      definition: { type: 'heading', label: 'Heading' }
    });
    expect(flat.cta.attributes).toMatchObject({ referenceType: 'component', referenceId: 'PlanCard', plan: 'Team' });
    expect(css).toContain(
      '[data-plitzi-el="hero"]{position:absolute!important;left:100px!important;top:50px!important'
    );
    expect(css).toContain('background:var(--primary)!important');
    expect(css).toContain(
      '[data-plitzi-el="title"]{position:absolute!important;left:120px!important;top:80px!important'
    );
    expect(css).toContain('transform:rotate(-6deg)!important');
  });

  // As converting it writes (`sketchWordsCss`): a link's words down the middle of its box, never on its top.
  it('draws a link’s words down the middle of its box, a heading’s from its top', () => {
    const { css } = pageSchemaOf(
      page([
        {
          id: 'more',
          parentId: 'pricing',
          type: 'object',
          kind: 'link',
          text: 'See prices',
          box: { x: 0, y: 0, width: 200, height: 44, rotation: 0 },
          z: 1,
          version: 1,
          look: { textAlign: 'center' }
        },
        {
          id: 'title',
          parentId: 'pricing',
          type: 'object',
          kind: 'heading',
          text: 'Simple pricing',
          box: { x: 0, y: 60, width: 300, height: 60, rotation: 0 },
          z: 2,
          version: 1,
          look: {}
        }
      ]),
      defaultsOf
    );

    expect(css).toContain('align-items:center!important;justify-content:center!important');
    expect(css).not.toMatch(/"title"\][^}]*align-items/);
  });

  // The same layers and objects, drawn as structure: greys, never the space's tokens, and nothing tried.
  it('draws a wireframe in greys: a heading dark, a button outlined, a picture crossed, no try', () => {
    const { css } = pageSchemaOf(
      {
        ...page(
          [
            {
              id: 'title',
              parentId: 'pricing',
              type: 'object',
              kind: 'heading',
              text: 'Simple pricing',
              box: { x: 0, y: 0, width: 300, height: 60, rotation: 0 },
              z: 1,
              version: 1,
              look: { color: 'primary', fontSize: 40 }
            },
            {
              id: 'cta',
              parentId: 'pricing',
              type: 'object',
              kind: 'button',
              text: 'Start',
              box: { x: 0, y: 80, width: 160, height: 48, rotation: 0 },
              z: 2,
              version: 1,
              look: { fill: 'primary', radius: 10 }
            },
            {
              id: 'photo',
              parentId: 'pricing',
              type: 'object',
              kind: 'image',
              box: { x: 0, y: 140, width: 300, height: 200, rotation: 0 },
              z: 3,
              version: 1,
              look: {}
            }
          ],
          { primary: '#ff0000' }
        ),
        fidelity: 'wireframe'
      },
      defaultsOf
    );

    expect(css).not.toContain('var(--primary)');
    expect(css).not.toContain('--primary:#ff0000');
    expect(css).toMatch(/"title"\][^}]*color:#27272a!important[^}]*/);
    expect(css).toMatch(/"title"\][^}]*font-size:40px!important/);
    expect(css).toMatch(/"cta"\][^}]*border:1px solid #a1a1aa!important[^}]*border-radius:10px!important/);
    expect(css).toMatch(/"photo"\][^}]*object-position:-99999px 0!important/);
  });

  it('draws a hand-drawn draft in pencil and handwriting, on paper, nothing in colour', () => {
    const { css } = pageSchemaOf(
      {
        ...page([
          {
            id: 'cta',
            parentId: 'pricing',
            type: 'object',
            kind: 'button',
            text: 'Start',
            box: { x: 0, y: 0, width: 160, height: 48, rotation: 0 },
            z: 1,
            version: 1,
            look: { fill: 'primary' }
          }
        ]),
        fidelity: 'hand-drawn'
      },
      defaultsOf
    );

    // Its handwriting carried with it, asked of no other server.
    expect(css).toMatch(/@font-face\{font-family:'Balsamiq Sans'[^}]*src:url\(data:font\/woff2/);
    // Paper ruled with dots, nothing on it in colour.
    expect(css).toMatch(
      /"pricing"\][^}]*background:radial-gradient\([^}]*#fffdf8!important[^}]*filter:grayscale\(1\)!important/
    );
    // Filled as a hand fills: hatched; its words in handwriting, its line drawn apart.
    expect(css).toMatch(
      /"cta"\]\{[^}]*Balsamiq Sans[^}]*background:repeating-linear-gradient\(-45deg[^}]*border:none!important/
    );
    // Its line drawn twice, as a hand does: firm through one pencil, lighter and past the corners through the other.
    expect(css).toMatch(
      /"cta"\]::before\{[^}]*border:2px solid #222222!important[^}]*filter:url\(#plitzi-sketch-pencil\)!important/
    );
    expect(css).toMatch(
      /"cta"\]::after\{[^}]*inset:-3px -2px -2px -3px!important[^}]*filter:url\(#plitzi-sketch-pencil-2\)!important/
    );
    expect(css).not.toContain('var(--primary)');
  });

  it('gives the page the token values it tries, and refuses a value that would break out of its rule', () => {
    expect(pageSchemaOf(page([], { primary: '#111111' }), defaultsOf).css).toContain('--primary:#111111');
    expect(pageSchemaOf(page([], { primary: 'red;} body{display:none' }), defaultsOf).css).not.toContain(
      'display:none'
    );
    expect(paintCss('red;} x')).toBeUndefined();
  });
});
