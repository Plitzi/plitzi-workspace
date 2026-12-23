import { describe, expect, it } from 'vitest';

import { joinStyle } from './joinStyle';
import { generateCache } from '../StyleHelper';
import processSelector from './processSelector';

import type { Style, StyleItem } from '@plitzi/sdk-shared';

const classOf = (name: string, css: Record<string, string>): StyleItem => {
  const item = { name, type: 'class', attributes: { base: { default: css } }, cache: '' } as unknown as StyleItem;

  return { ...item, cache: processSelector(item) };
};

const styleOf = (classes: Record<string, Record<string, string>>, more: Partial<Style> = {}): Style => {
  const style = {
    platform: {
      desktop: Object.fromEntries(Object.entries(classes).map(([name, css]) => [name, classOf(name, css)])),
      tablet: {},
      mobile: {}
    },
    variables: {},
    fonts: [],
    keyframes: {},
    theme: { default: 'system', schemes: ['light', 'dark'] },
    mode: 'desktop-first',
    cache: '',
    ...more
  } as unknown as Style;

  return { ...style, cache: generateCache(style) };
};

const base = styleOf({ card: { width: '280px', color: 'red' } });

describe('two styles that went their own way, joined', () => {
  it('compiles the sheet the site draws from what both sides did', () => {
    const mine = styleOf({ card: { width: '300px', color: 'red' }, fresh: { color: 'pink' } });
    const theirs = styleOf({ card: { width: '280px', color: 'blue' } });
    const { document, clashes } = joinStyle(base, mine, theirs, () => 'mine');

    expect(clashes).toEqual([]);
    expect(document.cache).toContain('width:300px');
    expect(document.cache).toContain('color:blue');
    expect(document.cache).toContain('color:pink');
    expect(document.cache).not.toContain('280px');
    expect(document.cache).toBe(styleOf({ card: { width: '300px', color: 'blue' }, fresh: { color: 'pink' } }).cache);
  });

  it('says the property both changed, and keeps the side chosen', () => {
    const mine = styleOf({ card: { width: '300px', color: 'red' } });
    const theirs = styleOf({ card: { width: '320px', color: 'red' } });
    const { document, clashes } = joinStyle(base, mine, theirs, () => 'theirs');

    expect(clashes[0].parts).toEqual([
      { path: 'desktop.attributes.base.default.width', mine: '300px', theirs: '320px' }
    ]);
    expect(document.cache).toContain('320px');
  });

  it('brings the keyframes with the rest', () => {
    const keyframes = { pulse: { from: { opacity: '0' } } } as unknown as Style['keyframes'];

    expect(joinStyle(base, { ...base, keyframes }, base, () => 'mine').document.keyframes).toEqual(keyframes);
  });
});
