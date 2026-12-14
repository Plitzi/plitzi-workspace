import { describe, expect, it } from 'vitest';

import { SKETCH_BLOCKS, buildSketchBlock } from './catalogue';
import { sketchBlockPalette } from './palette';
import { blockOperations } from './spec';
import { SKETCH_PAGE_TEMPLATES, sketchTemplateOperations } from './templates';
import { applySketchOperations } from '../operations';
import { SKETCH_PAGE_SIZES } from '../operations/defaults';
import { context, page, sketch, space } from '../tests/fixtures';

import type { SketchSpace } from '../space';
import type { SketchPageWidth } from '@plitzi/sdk-shared/sketch';

/** A space named as most design systems name their colours. */
const named: SketchSpace = {
  ...space,
  colors: {
    background: '#ffffff',
    foreground: '#0a0a0a',
    card: '#fafafa',
    border: '#e5e5e5',
    'muted-foreground': '#525252',
    primary: '#1d4ed8',
    'primary-foreground': '#ffffff'
  }
};

const WIDTHS: SketchPageWidth[] = ['desktop', 'tablet', 'phone'];

const idsFrom = () => {
  let next = 0;

  return (prefix: string) => {
    next += 1;

    return `${prefix}-${String(next)}`;
  };
};

describe('the palette', () => {
  it("paints with the space's own tokens by their usual names, and plain values where it has none", () => {
    expect(sketchBlockPalette(named)).toMatchObject({
      surface: 'background',
      text: 'foreground',
      raised: 'card',
      primary: 'primary',
      onPrimary: 'primary-foreground'
    });
    expect(sketchBlockPalette({ colors: {} })).toMatchObject({ surface: '#ffffff', primary: '#4f46e5' });
  });
});

describe('every block', () => {
  for (const block of SKETCH_BLOCKS) {
    for (const width of WIDTHS) {
      for (const [label, of] of [
        ['named tokens', named],
        ['no tokens', { ...space, colors: {} }]
      ] as const) {
        it(`${block.id} is written by an agent with nothing to look at — ${width}, ${label}`, () => {
          const size = SKETCH_PAGE_SIZES[width];
          const built = buildSketchBlock(block, size.width, of);
          const target = page([], { breakpoint: width, width: size.width, height: Math.ceil(built.height) + 10 });
          const { operations } = blockOperations(built, { pageId: 'home', at: { x: 0, y: 0 } }, idsFrom());
          const result = applySketchOperations(
            { sketch: sketch(['home']), pages: { home: target } },
            operations,
            context({ writer: 'agent', space: of })
          );

          expect(result.ok ? [] : result.problems.map(problem => `${problem.code}: ${problem.message}`)).toEqual([]);
          expect(built.width).toBeLessThanOrEqual(size.width);
        });
      }
    }
  }
});

describe('every page template', () => {
  for (const template of SKETCH_PAGE_TEMPLATES) {
    it(`${template.id} makes a page as tall as its blocks, written by an agent with nothing to look at`, () => {
      const operations = sketchTemplateOperations(
        template,
        { id: 'made', title: template.title, breakpoint: 'desktop', width: 1440, height: 900, x: 2000, y: 0 },
        named,
        idsFrom()
      );
      const result = applySketchOperations(
        { sketch: sketch([]), pages: {} },
        operations,
        context({ writer: 'agent', space: named })
      );

      expect(result.ok ? [] : result.problems.map(problem => `${problem.code}: ${problem.message}`)).toEqual([]);
      if (result.ok) {
        expect(result.state.sketch.pageIds).toEqual(['made']);
        expect(result.state.pages.made.height).toBeGreaterThanOrEqual(900);
      }
    });
  }
});
