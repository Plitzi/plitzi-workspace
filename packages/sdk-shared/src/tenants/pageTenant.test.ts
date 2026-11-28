import { describe, expect, it } from 'vitest';

import { pageServedFor, pageTenantOf } from './pageTenant';

describe('a page and the businesses a space serves', () => {
  it('is served at both addresses when it says nothing', () => {
    expect(pageServedFor({}, true)).toBe(true);
    expect(pageServedFor(undefined, false)).toBe(true);
  });

  it("is a business's only under one, and the product's only at the space's own address", () => {
    expect(pageServedFor({ tenant: 'required' }, true)).toBe(true);
    expect(pageServedFor({ tenant: 'required' }, false)).toBe(false);
    expect(pageServedFor({ tenant: 'none' }, false)).toBe(true);
    expect(pageServedFor({ tenant: 'none' }, true)).toBe(false);
  });

  it('reads nothing but the two words it takes', () => {
    expect(pageTenantOf({ tenant: 'always' })).toBeUndefined();
    expect(pageServedFor({ tenant: true }, false)).toBe(true);
  });
});
