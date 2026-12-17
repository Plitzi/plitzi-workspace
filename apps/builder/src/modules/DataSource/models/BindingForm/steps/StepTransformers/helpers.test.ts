import { describe, expect, it } from 'vitest';

import { transformerOptionsFor } from './helpers';

// The builder offered every transformer anywhere: a person could pick `styleSelector` for a CSS property, which the
// linter refuses and which never switched a class.
describe('the transformers a binding is offered', () => {
  const values = (category: string, to: string, current = '') =>
    transformerOptionsFor(category, to, current).map(option => option.value);

  it('offers styleSelector only on a slot’s class, and keeps the one a binding already runs', () => {
    expect(values('initialState', 'styleSelectors.base')).toContain('styleSelector');
    expect(values('style', 'width')).not.toContain('styleSelector');
    expect(values('style', 'width')).not.toContain('styleVariant');
    expect(values('initialState', 'styleVariant')).toContain('styleVariant');
    expect(values('style', 'width')).toContain('twigTemplate');
    expect(values('style', 'base', 'styleSelector')).toContain('styleSelector');
  });
});
