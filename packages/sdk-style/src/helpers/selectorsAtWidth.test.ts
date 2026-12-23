import { describe, expect, it } from 'vitest';

import { selectorsAtWidth } from './selectorsAtWidth';

import type { StyleItem } from '@plitzi/sdk-shared';

const item = (name: string, color: string): StyleItem => ({
  name,
  type: 'class',
  attributes: { base: { default: { color } } },
  cache: `.${name}{color:${color};}`
});

describe('selectorsAtWidth', () => {
  it('lists what the other widths dress too, with no rules at this one', () => {
    const platform = {
      desktop: { card: item('card', 'red'), title: item('title', 'red') },
      tablet: { card: item('card', 'blue') },
      mobile: { note: item('note', 'red') }
    };
    const tablet = selectorsAtWidth(platform, 'tablet');

    expect(Object.keys(tablet)).toEqual(['card', 'title', 'note']);
    expect(tablet.card).toBe(platform.tablet.card);
    expect(tablet.title).toEqual({ name: 'title', type: 'class', attributes: { base: { default: {} } }, cache: '' });
  });

  it('is empty before the style has loaded', () => {
    expect(selectorsAtWidth(undefined, 'desktop')).toEqual({});
  });
});
