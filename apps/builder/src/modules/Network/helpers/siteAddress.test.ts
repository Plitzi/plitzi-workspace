import { describe, expect, it } from 'vitest';

import { siteAddressOf } from './siteAddress';

describe('siteAddressOf', () => {
  it('opens a space where this deployment serves it, the cloud when nobody says', () => {
    expect(siteAddressOf('shop', 'plitzi.local', '/journal')).toBe('https://shop.plitzi.local/journal');
    expect(siteAddressOf('shop')).toBe('https://shop.plitzi.app');
    expect(siteAddressOf(undefined, '')).toBe('https://subdomain.plitzi.app');
  });
});
