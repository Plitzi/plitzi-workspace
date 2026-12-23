import { describe, expect, it } from 'vitest';

import { elementById, findElementByRef, findPageByRef } from './space';
import { buildSpace } from '../tests/helpers';

describe('a space looked up by name', () => {
  it('knows only the names the space gave: one every object answers to is nobody', () => {
    const { schema } = buildSpace();
    for (const name of ['constructor', '__proto__', 'toString']) {
      expect(elementById(schema, name)).toBeUndefined();
      expect(findElementByRef(schema, name)).toBeUndefined();
      expect(findPageByRef(schema, name)).toBeUndefined();
    }
  });
});
