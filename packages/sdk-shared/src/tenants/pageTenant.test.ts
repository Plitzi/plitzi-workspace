import { describe, expect, it } from 'vitest';

import { folderTenantOf, pageAudienceOf, pageServedFor, pageTenantOf } from './pageTenant';

import type { PageFolder } from '../types';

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

  describe('in a folder', () => {
    const folders: PageFolder[] = [
      { id: 'dashboard', name: 'Dashboard', slug: 'manage', tenant: 'required' },
      { id: 'settings', name: 'Settings', slug: 'settings', parentId: 'dashboard' },
      { id: 'account', name: 'Account', slug: '' },
      { id: 'loop-a', name: 'A', slug: 'a', parentId: 'loop-b' },
      { id: 'loop-b', name: 'B', slug: 'b', parentId: 'loop-a' }
    ];

    it('takes the nearest folder that says whom it serves, through folders that say nothing', () => {
      expect(folderTenantOf('dashboard', folders)).toBe('required');
      expect(folderTenantOf('settings', folders)).toBe('required');
      expect(folderTenantOf('account', folders)).toBeUndefined();
      expect(folderTenantOf('missing', folders)).toBeUndefined();
      expect(folderTenantOf('loop-a', folders)).toBeUndefined();
    });

    it("is its folder's audience whatever it says itself, and its own where no folder says one", () => {
      expect(pageAudienceOf({ folder: 'settings', tenant: 'none' }, folders)).toBe('required');
      expect(pageServedFor({ folder: 'settings' }, false, folders)).toBe(false);
      expect(pageAudienceOf({ folder: 'account', tenant: 'none' }, folders)).toBe('none');
      expect(pageAudienceOf({ folder: 'account' }, folders)).toBeUndefined();
    });
  });
});
