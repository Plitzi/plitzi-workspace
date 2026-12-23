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

  it('redirect-loop: refuses pages that send a visitor round, and not a sign-in and what it opens', () => {
    const between = (home: Record<string, unknown>, about: Record<string, unknown>) =>
      withChange(({ schema }) => {
        const [first, second] = schema.pages;
        const sends = (to: string) => ({ unauthorizedBehaviour: 'redirect', unauthorizedPageRedirect: to });
        Object.assign(schema.flat[first].attributes, sends(second), home);
        Object.assign(schema.flat[second].attributes, sends(first), about);
      });
    const members = { accessLevel: 'authenticated' };

    expect(errorsOf(between(members, members))).toContain('redirect-loop');
    expect(errorsOf(between(members, { accessLevel: 'public' }))).not.toContain('redirect-loop');
    expect(errorsOf(between(members, {}))).not.toContain('redirect-loop');
  });
});
