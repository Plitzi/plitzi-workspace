import { describe, expect, it } from 'vitest';

import { diffStyle } from '@plitzi/sdk-shared/history';

import { stepStyle, styleClashes } from './stepStyle';
import { createBaseStyle, paramsBase } from '../StyleMap/tests/StyleMap';
import StyleReducer, { StyleActions } from '../StyleReducer';

import type { Style } from '@plitzi/sdk-shared';

const base = (): Style => ({
  ...createBaseStyle(),
  theme: { default: 'light', schemes: ['light', 'dark'] },
  cache: ''
});

const card = StyleReducer(base(), {
  type: StyleActions.STYLE_ADD_SELECTOR,
  displayMode: 'desktop',
  selector: 'card',
  selectorType: 'class',
  path: 'color',
  value: 'red',
  params: paramsBase
});

const set = (style: Style, path: 'color' | 'font-size', value: string): Style =>
  StyleReducer(style, {
    type: StyleActions.STYLE_UPDATE_SELECTOR,
    displayMode: 'desktop',
    selector: 'card',
    path,
    value,
    params: { ...paramsBase, styleSelector: 'base' }
  });

describe('a style step over what others changed since', () => {
  const mine = set(card, 'color', 'blue');
  const undo = diffStyle(mine, card);

  it('takes back its own property of a class somebody else changed too, its rule compiled again', () => {
    const now = set(mine, 'font-size', '20px');

    expect(styleClashes(now, undo)).toEqual([]);
    const { platform, cache } = stepStyle(now, undo);
    expect(platform.desktop.card.cache).toContain('red');
    expect(platform.desktop.card.cache).toContain('20px');
    expect(platform.desktop.card.cache).not.toContain('blue');
    expect(cache).toContain(platform.desktop.card.cache);
  });

  it('says it when they changed the same property', () => {
    expect(styleClashes(set(mine, 'color', 'green'), undo).map(entry => entry.id)).toEqual(['card']);
  });

  it('is the style before it when nobody changed anything', () => {
    expect(stepStyle(mine, undo)).toEqual(card);
  });
});
