import { describe, expect, it } from 'vitest';

import { errorsOf, homeId, withChange } from './tests/lintFixture';

const homeWith = (attributes: Record<string, unknown>) =>
  withChange(({ schema }) => Object.assign(schema.flat[homeId(schema)].attributes, attributes));

describe('lintSpace / who a page is for', () => {
  it('refuses permissions the server cannot keep', () => {
    expect(errorsOf(homeWith({ access: { permissions: [] } }))).toContain('page-access');
    expect(errorsOf(homeWith({ access: 'seeOffers' }))).toContain('page-access');
  });

  it('refuses permissions on a page only for signed-out visitors: nobody could open it', () => {
    const access = { permissions: ['seeOffers'] };

    expect(errorsOf(homeWith({ accessLevel: 'public', access }))).toContain('page-access');
    expect(errorsOf(homeWith({ accessLevel: 'authenticated', access }))).not.toContain('page-access');
  });

  // What the page's settings leave when its permissions are taken away, which stopped the space from being published.
  it('reads an empty `access` as none', () => {
    expect(errorsOf(homeWith({ access: '' }))).not.toContain('page-access');
  });
});
