import { describe, expect, it } from 'vitest';

import { readSketchOperations } from '@plitzi/sdk-shared/sketch';

import { sketchNodesFromSpace, sketchPaintOf } from './fromSpace';
import { applySketchOperations } from './operations';
import { context, sketch } from './tests/fixtures';
import { sketchTakenOf } from './writeBack';

import type { Element } from '@plitzi/sdk-shared';

const element = (id: string, type: string, attributes: Record<string, unknown> = {}, items?: string[]): Element => ({
  id,
  attributes,
  definition: {
    type,
    label: '',
    rootId: 'about',
    ...(items ? { items } : {}),
    styleSelectors: { base: type === 'heading' ? 'hero-title' : '' }
  }
});

const flat = {
  about: element('about', 'page', {}, ['hero', 'gone']),
  hero: element('hero', 'container', {}, ['title', 'photo']),
  title: element('title', 'heading', { content: 'About us' }),
  photo: element('photo', 'image', { src: '/team.jpg', alt: 'The team' }),
  gone: element('gone', 'text', { content: 'Hidden' })
};

const measured = {
  about: { box: { x: 0, y: 0, width: 1440, height: 900 } },
  hero: {
    box: { x: 120, y: 80, width: 1200, height: 400 },
    arrangement: { mode: 'column' as const, gap: 24, padding: 32, align: 'start' as const }
  },
  title: { box: { x: 152, y: 112, width: 600, height: 60 }, look: { color: 'ink' } },
  photo: { box: { x: 152, y: 196, width: 400, height: 250 } }
};

describe('a page of the space drawn into a sketch', () => {
  it('keeps each element’s id, a container a layer as it stacks, each object where the render put it', () => {
    const drawn = sketchNodesFromSpace({ flat, rootId: 'about', pageId: 'p1', measured });

    expect(drawn.skipped).toEqual(['gone']);
    expect(drawn).toMatchObject({ width: 1440, height: 900 });
    expect(drawn.nodes).toEqual([
      expect.objectContaining({
        id: 'hero',
        type: 'layer',
        parentId: 'p1',
        box: { x: 120, y: 80, width: 1200, height: 400, rotation: 0 },
        arrangement: { mode: 'column', gap: 24, padding: 32, align: 'start' }
      }),
      expect.objectContaining({
        id: 'title',
        kind: 'heading',
        parentId: 'hero',
        text: 'About us',
        classes: ['hero-title'],
        look: { color: 'ink' },
        box: { x: 0, y: 0, width: 600, height: 60, rotation: 0 }
      }),
      expect.objectContaining({ id: 'photo', kind: 'image', src: '/team.jpg', alt: 'The team', z: 2 })
    ]);
  });

  it('is written as a sketch page whole, through the same checks as any write', () => {
    const drawn = sketchNodesFromSpace({ flat, rootId: 'about', pageId: 'p1', measured });
    const read = readSketchOperations([
      {
        op: 'addPage',
        id: 'p1',
        title: 'About',
        width: drawn.width,
        height: drawn.height,
        source: { kind: 'space-page', pageId: 'about', taken: sketchTakenOf(flat, Object.keys(flat), drawn.nodes, 1) }
      },
      { op: 'put', pageId: 'p1', nodes: drawn.nodes }
    ]);
    expect(read.ok).toBe(true);
    if (!read.ok) {
      return;
    }

    const written = applySketchOperations(
      { sketch: sketch([]), pages: {} },
      read.operations,
      context({ writer: 'person' })
    );

    expect(written.ok ? Object.keys(written.state.pages.p1.nodes) : written).toEqual(['hero', 'title', 'photo']);
  });

  it('names a colour by the space’s token of the same value, or keeps it', () => {
    const colors = { ink: '#111111', primary: '#1E3A8A' };

    expect(sketchPaintOf('rgb(17, 17, 17)', colors)).toBe('ink');
    expect(sketchPaintOf('#1e3a8a', colors)).toBe('primary');
    expect(sketchPaintOf('rgba(0, 0, 0, 0.5)', colors)).toBe('#00000080');
    expect(sketchPaintOf('transparent', colors)).toBe('transparent');
  });
});
