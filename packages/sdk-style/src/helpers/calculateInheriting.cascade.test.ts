import { describe, expect, it } from 'vitest';

import calculateInheriting from './calculateInheriting';
import { baseElement } from './tests/calculateInheriting';

import type { ComponentDefinition, Schema, Style, StyleItem, StyleObject } from '@plitzi/sdk-shared';

const item = (name: string, rules: StyleObject, componentType?: string): StyleItem => ({
  name,
  type: componentType ? 'element' : 'class',
  componentType,
  attributes: { base: { default: rules } },
  cache: ''
});

const definitions = {
  page: { defaultStyle: { style: { base: { default: { 'font-family': 'Arial', display: 'flex' } } } } }
} as unknown as Record<string, ComponentDefinition>;

const button = { ...baseElement, definition: { ...baseElement.definition, parentId: 'page' } };
const flat: Schema['flat'] = {
  page: {
    id: 'page',
    attributes: {},
    definition: { label: 'Page', type: 'page', rootId: 'page', styleSelectors: { base: 'page-look' } }
  }
};

const shownAt = (platform: Style['platform'], displayMode: 'desktop' | 'tablet' | 'mobile') =>
  calculateInheriting(button, 'button', flat, platform, definitions, { displayMode });

// The panel is read as what the page shows: it named a font the page did not have, and a person put right what was.
describe('calculateInheriting — what the page shows', () => {
  it('counts how the space dresses an ancestor’s type, before that type’s defaults', () => {
    const platform = {
      desktop: { page: item('page-type', { 'font-family': 'Geist' }, 'page') },
      tablet: {},
      mobile: {}
    };

    expect(shownAt(platform, 'desktop').style['font-family'][0]).toMatchObject({ key: 'page-type', value: 'Geist' });
  });

  it('takes the nearest width that reaches the one edited, and none narrower than it', () => {
    const platform = {
      desktop: { 'page-look': item('page-look', { color: 'black' }) },
      tablet: { 'page-look': item('page-look', { color: 'gray' }) },
      mobile: { 'page-look': item('page-look', { color: 'red' }) }
    };

    expect(shownAt(platform, 'desktop').style.color.map(({ value }) => value)).toEqual(['black']);
    expect(shownAt(platform, 'tablet').style.color.map(({ value }) => value)).toEqual(['gray', 'black']);
    expect(shownAt(platform, 'mobile').style.color[0].value).toBe('red');
  });

  it('inherits what the class being edited says at a wider width', () => {
    const platform = { desktop: { btn: item('btn', { color: 'blue' }) }, tablet: {}, mobile: {} };

    expect(shownAt(platform, 'desktop').style.color).toBeUndefined();
    expect(shownAt(platform, 'tablet').style.color[0]).toMatchObject({ value: 'blue', displayMode: 'desktop' });
  });

  it('says how the parent lays its children out by its class before its type’s default', () => {
    const platform = { desktop: { 'page-look': item('page-look', { display: 'grid' }) }, tablet: {}, mobile: {} };

    expect(shownAt(platform, 'desktop').parentStyle.display).toBe('grid');
  });
});
