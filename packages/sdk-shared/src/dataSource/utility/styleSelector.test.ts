import { describe, expect, it } from 'vitest';

import styleSelector from './styleSelector';

import type { DataSourceUtilityParamsValue, Element } from '../../types';

const element: Partial<Element> = {
  definition: { rootId: 'home', label: 'Card', type: 'container', styleSelectors: { base: 'card' } }
};

const run = (source: unknown, params: DataSourceUtilityParamsValue, held?: string): unknown =>
  styleSelector.callback(source, params, element, held === undefined ? {} : { sourceTo: held });

describe('the `styleSelector` transformer', () => {
  // Not appended, it answered nothing: a binding that switched an element's class left it with none.
  it('replaces the class with the one it names', () => {
    expect(run('ignored', { selector: 'card--dark' })).toBe('card--dark');
  });

  it('takes the class the data says when it names none', () => {
    expect(run(' card--dark ', {})).toBe('card--dark');
    expect(run(42, {})).toBe('');
  });

  it('appends to what the field held, or to the element’s own class', () => {
    expect(run('', { selector: 'is-open', append: true }, 'menu')).toBe('menu is-open');
    expect(run('', { selector: 'is-open', append: true, originalSelector: true })).toBe('card is-open');
  });
});
