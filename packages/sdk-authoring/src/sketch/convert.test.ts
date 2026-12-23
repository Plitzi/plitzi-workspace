import { describe, expect, it } from 'vitest';

import { authorSnippet } from '../index';
import { sketchLinkTargetsOf, sketchPageToSnippet, SKETCH_CONVERT_PRESETS } from './convert';
import { sketchSpaceClassesOf } from './space';
import { author, layer, object, page } from './tests/fixtures';

import type { SketchConvertOptions } from './convert';
import type { ElementSpec } from '../schema/types';
import type { Style } from '@plitzi/sdk-shared';

const everything = { name: 'Pricing', parts: SKETCH_CONVERT_PRESETS.everything };

const childrenOf = (spec: ElementSpec): ElementSpec[] => spec.children ?? [];

describe('a sketch page made a snippet', () => {
  it('maps each object to its element kind and authors with no warning', () => {
    const drawn = page([
      object('title', {
        kind: 'heading',
        text: 'Simple pricing',
        box: { x: 100, y: 80, width: 600, height: 60, rotation: 0 }
      }),
      object('lead', { text: 'Pay for what you use', box: { x: 100, y: 180, width: 600, height: 40, rotation: 0 } }),
      object('start', { kind: 'button', text: 'Start', box: { x: 100, y: 260, width: 160, height: 48, rotation: 0 } })
    ]);

    const { snippet, elements, positioned } = sketchPageToSnippet(drawn, everything);
    const authored = authorSnippet(snippet);

    expect(childrenOf(snippet.root).map(child => child.type)).toEqual(['heading', 'text', 'button']);
    expect(childrenOf(snippet.root)[0].attributes).toMatchObject({ content: 'Simple pricing' });
    expect(Object.keys(elements)).toEqual(['title', 'lead', 'start']);
    expect(positioned).toEqual([]);
    expect(authored.warnings).toEqual([]);
  });

  // A converted form's fields had no label, and their labels were texts beside them no screen reader tied to them.
  it('makes the words drawn just above a field its label, and no element of their own', () => {
    const drawn = page([
      object('email-label', { text: 'Email', box: { x: 100, y: 100, width: 120, height: 20, rotation: 0 } }),
      object('email', {
        kind: 'input',
        text: '',
        placeholder: 'ana@example.com',
        box: { x: 100, y: 128, width: 320, height: 40, rotation: 0 }
      }),
      object('note', { text: 'We never share it', box: { x: 100, y: 260, width: 320, height: 20, rotation: 0 } }),
      object('named', { kind: 'input', text: 'Phone', box: { x: 100, y: 300, width: 320, height: 40, rotation: 0 } })
    ]);

    const { snippet } = sketchPageToSnippet(drawn, everything);
    const children = childrenOf(snippet.root);

    expect(children.map(child => child.id)).toEqual(['email', 'note', 'named']);
    expect(children[0].attributes).toMatchObject({ label: 'Email', placeholder: 'ana@example.com' });
    // Too far above to be its label, and a field that says its own words keeps them.
    expect(children[1].attributes).toMatchObject({ content: 'We never share it' });
    expect(children[2].attributes).toMatchObject({ label: 'Phone' });
    expect(authorSnippet(snippet).warnings).toEqual([]);
  });

  // `font-family: font-display` named no font: a token is written as the space's variable, a family as itself.
  it('writes a font the space has as a token as its variable, and a family as its name', () => {
    const drawn = page([
      object('title', { kind: 'heading', text: 'Hi', look: { font: 'font-display' } }),
      object('lead', { text: 'There', look: { font: 'Source Serif 4' } })
    ]);

    const { snippet } = sketchPageToSnippet(drawn, {
      ...everything,
      spaceVariables: { custom: { 'font-display': '"Fraunces", serif' } }
    });
    const families = Object.values(snippet.classes).map(css => css['font-family']);

    expect(families.sort()).toEqual(['"Source Serif 4"', 'var(--font-display)']);
    expect(snippet.variables).toEqual({ custom: { 'font-display': '"Fraunces", serif' } });
  });

  it('makes a band of what shares a height a row, stacked on a phone', () => {
    const drawn = page([
      object('a', { box: { x: 100, y: 100, width: 300, height: 200, rotation: 0 } }),
      object('b', { box: { x: 440, y: 100, width: 300, height: 200, rotation: 0 } }),
      object('c', { box: { x: 780, y: 100, width: 300, height: 200, rotation: 0 } })
    ]);

    const { snippet } = sketchPageToSnippet(drawn, everything);

    expect(snippet.root.css).toMatchObject({
      display: 'flex',
      'flex-direction': { desktop: 'row', mobile: 'column' },
      gap: '40px',
      // Where the band was drawn, kept at desktop width, less the board left empty under it; a phone's own margin.
      padding: { desktop: '100px 0 0px 100px', mobile: '16px' }
    });
  });

  it('keeps positioned what overlaps, and says so', () => {
    const drawn = page([
      object('picture', { kind: 'image', box: { x: 0, y: 0, width: 1440, height: 600, rotation: 0 } }),
      object('over', {
        kind: 'heading',
        text: 'Over the picture',
        box: { x: 100, y: 200, width: 600, height: 60, rotation: 0 }
      })
    ]);

    const { snippet, positioned } = sketchPageToSnippet(drawn, everything);

    expect(positioned).toEqual(['home']);
    expect(childrenOf(snippet.root).find(child => child.id === 'over')?.css).toMatchObject({
      position: 'absolute',
      left: '100px',
      top: '200px'
    });
  });

  it('places a free layer as the person or their agent says', () => {
    const drawn = page([
      object('picture', { kind: 'image', box: { x: 0, y: 0, width: 1440, height: 600, rotation: 0 } }),
      object('over', { kind: 'heading', text: 'Over', box: { x: 100, y: 200, width: 600, height: 60, rotation: 0 } })
    ]);

    const { positioned, snippet } = sketchPageToSnippet(drawn, { ...everything, layouts: { home: 'column' } });

    expect(positioned).toEqual([]);
    expect(snippet.root.css).toMatchObject({ display: 'flex', 'flex-direction': 'column' });
  });

  // Three plans side by side were squeezed into a phone's width; an icon and its word are not a row to stack.
  it('stacks on a phone an arranged row that does not fit there, and only that one', () => {
    const wide = layer('plans', {
      arrangement: { mode: 'row', gap: 24, padding: 0, align: 'stretch' },
      box: { x: 0, y: 0, width: 700, height: 100, rotation: 0 }
    });
    const small = layer('note', {
      arrangement: { mode: 'row', gap: 8, padding: 0, align: 'center' },
      box: { x: 0, y: 200, width: 200, height: 40, rotation: 0 }
    });
    const sized = (id: string, parentId: string, width: number) =>
      object(id, { parentId, box: { x: 0, y: 0, width, height: 40, rotation: 0 } });
    const drawn = page([
      wide,
      sized('one', 'plans', 300),
      sized('two', 'plans', 300),
      small,
      sized('dot', 'note', 24),
      sized('word', 'note', 120)
    ]);

    const [plans, note] = childrenOf(sketchPageToSnippet(drawn, everything).snippet.root);

    expect(plans.css).toMatchObject({ 'flex-direction': { desktop: 'row', mobile: 'column' } });
    expect(note.css).toMatchObject({ 'flex-direction': 'row' });
  });

  it('titles the page by its largest heading, unless the page it goes into has a title', () => {
    const headings = [
      object('kicker', {
        kind: 'heading',
        text: 'Weddings',
        look: { fontSize: 18 },
        box: { x: 0, y: 0, width: 300, height: 30, rotation: 0 }
      }),
      object('hero', {
        kind: 'heading',
        text: 'Your day here',
        look: { fontSize: 48 },
        box: { x: 0, y: 40, width: 900, height: 60, rotation: 0 }
      })
    ];
    const levels = (options: Partial<SketchConvertOptions>) =>
      childrenOf(sketchPageToSnippet(page(headings), { ...everything, ...options }).snippet.root).map(
        child => child.attributes?.subType
      );

    expect(levels({})).toEqual(['h2', 'h1']);
    expect(levels({ titled: true })).toEqual(['h2', 'h2']);
  });

  // The page was made at the name its own root had, and what the space already held was refused whole.
  it('gives no id the page nor the space may have already', () => {
    const drawn = page([object('hero', { kind: 'heading', text: 'Hi' })]);
    const { snippet, elements } = sketchPageToSnippet(drawn, {
      ...everything,
      name: 'Weddings',
      takenIds: new Set(['hero'])
    });

    expect(snippet.root.id).toBe('weddings-content');
    expect(elements.hero).toBe('hero-2');
  });

  it('converts an arranged layer as it is', () => {
    const grid = layer('plans', { arrangement: { mode: 'grid', columns: 3, gap: 24, padding: 16, align: 'start' } });
    const drawn = page([grid, object('one', { parentId: 'plans' }), object('two', { parentId: 'plans' })]);

    const { snippet } = sketchPageToSnippet(drawn, everything);
    const plans = childrenOf(snippet.root)[0];

    expect(plans.css).toMatchObject({
      display: 'grid',
      'grid-template-columns': { desktop: 'repeat(3, minmax(0, 1fr))', mobile: 'repeat(1, minmax(0, 1fr))' },
      gap: '24px'
    });
    expect(childrenOf(plans)).toHaveLength(2);
  });

  it('leaves an empty image where a sketch’s own picture was, to set from the space’s media', () => {
    const drawn = page([
      object('hero', { kind: 'image', picture: { id: 'pic1', width: 1440, height: 600, preview: '' }, alt: 'A café' })
    ]);

    const { snippet, imagesToSet } = sketchPageToSnippet(drawn, everything);

    expect(childrenOf(snippet.root)[0].attributes).toMatchObject({ src: '', alt: 'A café' });
    expect(imagesToSet).toEqual(['hero']);
  });

  it('writes nothing where a sketch’s picture was with images left off', () => {
    const drawn = page([
      object('hero', { kind: 'image', picture: { id: 'pic1', width: 400, height: 300, preview: '' } }),
      object('lead', { box: { x: 100, y: 500, width: 400, height: 40, rotation: 0 } })
    ]);

    const { elements, imagesToSet } = sketchPageToSnippet(drawn, { name: 'Bare', parts: ['structure', 'content'] });

    expect(Object.keys(elements)).toEqual(['lead']);
    expect(imagesToSet).toEqual([]);
  });

  it('hands over the tokens the page tries only with design tries chosen', () => {
    const drawn = page([], { tries: { primary: '#0f766e' } });

    expect(sketchPageToSnippet(drawn, everything).tries).toEqual({ primary: '#0f766e' });
    expect(sketchPageToSnippet(drawn, { name: 'Bare', parts: ['structure', 'style'] }).tries).toEqual({});
  });

  it('makes the same look one class, and wears the space’s own where it matches', () => {
    const look = { fill: 'primary', radius: 8 };
    const drawn = page([
      object('a', { kind: 'shape', look, box: { x: 100, y: 100, width: 200, height: 200, rotation: 0 } }),
      object('b', { kind: 'shape', look, box: { x: 400, y: 100, width: 200, height: 200, rotation: 0 } }),
      object('c', {
        kind: 'heading',
        text: 'Hi',
        look: { color: '#ff0000' },
        box: { x: 100, y: 400, width: 400, height: 60, rotation: 0 }
      })
    ]);

    const { classes, snippet } = sketchPageToSnippet(drawn, {
      ...everything,
      spaceClasses: { 'alert-title': { color: '#ff0000' } }
    });

    expect(classes).toEqual([
      { name: 'pricing-shape', nodeIds: ['a', 'b'], reused: false },
      { name: 'alert-title', nodeIds: ['c'], reused: true }
    ]);
    expect(Object.keys(snippet.classes)).toEqual(['pricing-shape']);
  });

  // A link is at least as tall as a finger: its words down the middle of its box, as a button's are.
  it('lays a link’s words down the middle of its box, across it as its alignment says', () => {
    const drawn = page([
      object('more', {
        kind: 'link',
        text: 'See prices',
        look: { textAlign: 'end' },
        box: { x: 100, y: 80, width: 200, height: 44, rotation: 0 }
      })
    ]);

    const { snippet } = sketchPageToSnippet(drawn, everything);

    expect(Object.values(snippet.classes)).toContainEqual(
      expect.objectContaining({ display: 'inline-flex', 'align-items': 'center', 'justify-content': 'flex-end' })
    );
  });

  it('converts a wireframe as structure: its looks and tries left out, and says so', () => {
    const drawn = page([object('a', { kind: 'shape', look: { fill: 'primary' } })], {
      fidelity: 'wireframe',
      tries: { primary: '#ff0000' }
    });

    const conversion = sketchPageToSnippet(drawn, everything);

    expect(conversion.asStructure).toBe(true);
    expect(conversion.classes).toEqual([]);
    expect(conversion.tries).toEqual({});
  });

  it('writes no class with style left off', () => {
    const drawn = page([object('a', { kind: 'shape', look: { fill: 'primary' } })]);

    expect(sketchPageToSnippet(drawn, { name: 'Bare', parts: ['structure'] }).classes).toEqual([]);
  });

  it('writes a link to a page converted with it, and says the others not written', () => {
    const drawn = page([
      object('pricing', {
        kind: 'link',
        text: 'Pricing',
        linkTo: 'p2',
        box: { x: 100, y: 100, width: 100, height: 24, rotation: 0 }
      }),
      object('contact', {
        kind: 'link',
        text: 'Contact',
        linkTo: 'p3',
        box: { x: 300, y: 100, width: 100, height: 24, rotation: 0 }
      }),
      object('start', {
        kind: 'button',
        text: 'Start',
        linkTo: 'p2',
        box: { x: 500, y: 100, width: 120, height: 40, rotation: 0 }
      })
    ]);

    const { snippet, droppedLinks } = sketchPageToSnippet(drawn, {
      ...everything,
      linkTargets: { p2: 'pricing-page' }
    });

    expect(childrenOf(snippet.root)[0].attributes).toMatchObject({ href: 'pricing-page', mode: 'page' });
    expect(childrenOf(snippet.root)[2].flows).toEqual([
      [
        expect.objectContaining({ action: 'onClick' }),
        expect.objectContaining({ action: 'navigate', params: { urlType: 'page', url: 'pricing-page' } })
      ]
    ]);
    expect(droppedLinks).toEqual(['contact']);
  });

  it('converts only the layers chosen', () => {
    const drawn = page([
      layer('hero', { box: { x: 0, y: 0, width: 1440, height: 400, rotation: 0 } }),
      layer('plans', { box: { x: 0, y: 400, width: 1440, height: 400, rotation: 0 } })
    ]);

    const { elements } = sketchPageToSnippet(drawn, { ...everything, layers: ['plans'] });

    expect(Object.keys(elements)).toEqual(['plans']);
  });

  it('authors a whole page — layers, classes, an image to set, links, what stays positioned — saying the image to set', () => {
    const drawn = page([
      layer('hero', { name: 'Hero', box: { x: 0, y: 0, width: 1440, height: 600, rotation: 0 } }),
      object('cover', {
        parentId: 'hero',
        kind: 'image',
        picture: { id: 'pic1', width: 1440, height: 600, preview: '' },
        alt: 'A café',
        box: { x: 0, y: 0, width: 1440, height: 600, rotation: 0 }
      }),
      object('title', {
        parentId: 'hero',
        kind: 'heading',
        text: 'Lumen',
        look: { color: 'ink', fontSize: 64 },
        box: { x: 120, y: 200, width: 800, height: 80, rotation: 0 }
      }),
      layer('plans', {
        arrangement: { mode: 'row', gap: 24, padding: 32, align: 'stretch' },
        box: { x: 0, y: 600, width: 1440, height: 300, rotation: 0 }
      }),
      object('basic', { parentId: 'plans', kind: 'shape', look: { fill: 'surface', radius: 12, shadow: 'soft' } }),
      object('pro', { parentId: 'plans', kind: 'shape', look: { fill: 'surface', radius: 12, shadow: 'soft' } }),
      object('more', { parentId: 'plans', kind: 'link', text: 'See all', linkTo: 'p2' })
    ]);

    const { snippet, positioned, imagesToSet } = sketchPageToSnippet(drawn, {
      ...everything,
      linkTargets: { p2: '/plans' },
      spaceVariables: {
        color: { ink: { default: '#111111' }, surface: { default: '#ffffff' }, unread: { default: '#000000' } },
        shadow: { soft: '0 1px 2px #0002' }
      }
    });

    expect(positioned).toEqual(['hero']);
    expect(imagesToSet).toEqual(['cover']);
    expect(snippet.variables).toEqual({
      color: { ink: { default: '#111111' }, surface: { default: '#ffffff' } },
      shadow: { soft: '0 1px 2px #0002' }
    });
    // Written, the image to set said — held from publishing until it is — and the link to a page the snippet alone does
    // not hold (the space does).
    expect(authorSnippet(snippet).warnings.map(warning => [warning.code, warning.elementId])).toEqual([
      ['page-path-unknown', 'more'],
      ['image-without-picture', 'cover']
    ]);
  });
  it('reads the space’s classes by their rules at desktop width, as CSS names them', () => {
    const platform = {
      desktop: {
        'plan-card': {
          name: 'plan-card',
          type: 'class',
          attributes: { base: { default: { backgroundColor: '#fff', borderTopLeftRadius: '8px' } } },
          cache: ''
        },
        heading: { name: 'heading', type: 'element', attributes: {}, cache: '' }
      },
      tablet: {},
      mobile: {}
    } as unknown as Style['platform']; // Only the fields a class is read by; a whole StyleItem carries its cache too.

    expect(sketchSpaceClassesOf(platform)).toEqual({
      'plan-card': { 'background-color': '#fff', 'border-top-left-radius': '8px' }
    });
  });

  it('links to the pages already made, while they are still in the space', () => {
    const pages = {
      home: page([], { id: 'home' }),
      pricing: page([], { id: 'pricing', converted: { spacePageId: 'pricing-page', at: 1, by: author } }),
      gone: page([], { id: 'gone', converted: { spacePageId: 'old', at: 1, by: author } })
    };

    expect(sketchLinkTargetsOf(pages, new Set(['pricing-page']))).toEqual({ pricing: 'pricing-page' });
  });
});
