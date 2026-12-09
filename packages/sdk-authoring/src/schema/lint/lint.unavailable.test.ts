import { describe, expect, it } from 'vitest';

import { addElement, errorsOf, homeId, warningsOf, withChange } from './tests/lintFixture';

/**
 * The space's unavailable page (`pageType: 'unavailable'`) and the providers it stands in for (`essential`), pinned by
 * their codes: from a space the linter finds nothing in, the one thing each rule is about changed.
 */
describe('lintSpace — the unavailable page', () => {
  it('unavailable-page-twice', () => {
    const one = withChange(({ schema }) => {
      schema.flat[schema.pages[2]].attributes.pageType = 'unavailable';
    });
    const two = withChange(({ schema }) => {
      schema.flat[schema.pages[2]].attributes.pageType = 'unavailable';
      schema.flat[schema.pages[1]].attributes.pageType = 'unavailable';
      delete schema.flat[schema.pages[1]].attributes.slug;
    });

    expect(errorsOf(one)).toEqual([]);
    expect(errorsOf(two)).toContain('unavailable-page-twice');
  });

  it('unavailable-when', () => {
    const unknown = withChange(({ schema }) => {
      schema.flat[schema.pages[2]].attributes.pageType = 'unavailable';
      schema.flat[schema.pages[2]].attributes.unavailableWhen = ['providerFailed', 'serverGone'];
    });
    const elsewhere = withChange(({ schema }) => {
      schema.flat[schema.pages[1]].attributes.unavailableWhen = ['serverDown'];
    });

    expect(errorsOf(unknown)).toEqual(['unavailable-when']);
    expect(errorsOf(elsewhere)).toEqual(['unavailable-when']);
  });

  it('unavailable-page-server', () => {
    const documents = withChange(({ schema }) => {
      // The home made the unavailable page, a server provider on it — and another page the home.
      addElement(schema, { id: 'feed', type: 'apiContainer', attributes: { action: 'feed' } });
      schema.flat.feed.definition.runtime = 'server';
      const home = homeId(schema);
      schema.flat[home].attributes.pageType = 'unavailable';
      schema.flat[home].attributes.default = false;
      delete schema.flat[home].attributes.slug;
      const other = schema.pages.find(id => id !== home && !schema.flat[id].attributes.pageType);
      if (other) {
        schema.flat[other].attributes.default = true;
        schema.flat[other].attributes.slug = '';
      }
    });

    expect(warningsOf(documents)).toContain('unavailable-page-server');
  });

  it('essential-not-server', () => {
    const documents = withChange(({ schema }) => {
      addElement(schema, { id: 'orders', type: 'apiContainer', attributes: { query: '/orders', essential: true } });
    });

    expect(warningsOf(documents)).toContain('essential-not-server');
  });

  it('essential-unshown', () => {
    const marked = (unavailable: boolean) =>
      withChange(({ schema }) => {
        addElement(schema, { id: 'payments', type: 'apiContainer', attributes: { action: 'pay', essential: true } });
        schema.flat.payments.definition.runtime = 'server';
        if (unavailable) {
          schema.flat[schema.pages[2]].attributes.pageType = 'unavailable';
        }
      });

    expect(warningsOf(marked(false))).toContain('essential-unshown');
    expect(warningsOf(marked(true))).not.toContain('essential-unshown');
  });
});
