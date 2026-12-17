import { describe, expect, it } from 'vitest';

import { transformerFits } from './targets';

// A run bound `styleSelector` in `style`: the class it named was written as inline CSS and the element kept its own.
describe('where a transformer lands', () => {
  it('fits a class and the variants only where the state holds them, and every other transformer anywhere', () => {
    expect(transformerFits('styleSelector', 'initialState', 'styleSelectors.base')).toBe(true);
    expect(transformerFits('styleSelector', 'initialState', 'styleSelectors.label')).toBe(true);
    expect(transformerFits('styleSelector', 'style', 'base')).toBe(false);
    expect(transformerFits('styleSelector', 'attributes', 'className')).toBe(false);
    expect(transformerFits('styleSelector', 'initialState', 'visibility')).toBe(false);
    expect(transformerFits('styleVariant', 'initialState', 'styleVariant')).toBe(true);
    expect(transformerFits('styleVariant', 'style', 'color')).toBe(false);
    expect(transformerFits('styleVariant', 'initialState', 'styleSelectors.base')).toBe(false);
    expect(transformerFits('twigTemplate', 'style', 'width')).toBe(true);
  });
});
