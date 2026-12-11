import { describe, expect, it } from 'vitest';

import { changeRequestBody } from './helpers';

describe('a change request to a locked design system', () => {
  it('names its leads, at most five, and says what it is about', () => {
    const leads = ['ana', 'bruno', 'carla', 'dani', 'eva', 'fer'].map((name, index) => ({ userId: index, name }));

    expect(changeRequestBody(leads, 'variables', ' A warmer brand ')).toBe(
      "@ana @bruno @carla @dani @eva A change to the design system's variables: A warmer brand"
    );
    expect(changeRequestBody([], 'fonts', 'Inter')).toBe("A change to the design system's fonts: Inter");
  });
});
