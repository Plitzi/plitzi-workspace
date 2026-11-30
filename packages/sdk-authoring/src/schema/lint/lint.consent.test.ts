import { describe, expect, it } from 'vitest';

import { authorSpace, cookieConsent, embed, lintSpace } from '../../index';
import { IDENTITY } from '../tests/space';

import type { ElementSpec } from '../types';

const spaceWith = (...body: ElementSpec[]) =>
  authorSpace({
    name: 'Shop',
    settings: IDENTITY,
    permanentUrl: 'shop',
    pages: [{ name: 'Home', slug: '', body }]
  });

const map = embed({ id: 'map', src: 'https://maps.example.com/embed', title: 'Our shop', consent: 'marketing' });

describe('lintSpace — cookie consent', () => {
  it('finds nothing in a banner as the builder adds it', () => {
    expect(lintSpace(spaceWith(cookieConsent({ id: 'cookies' }), map))).toEqual({ errors: [], warnings: [] });
  });

  it('consent-not-asked: a frame waiting for cookies the banner does not ask about, or with no banner at all', () => {
    const notAsked = lintSpace(spaceWith(cookieConsent({ id: 'cookies', categories: ['analytics'] }), map));
    expect(notAsked.warnings.map(issue => issue.code)).toEqual(['consent-not-asked']);
    expect(notAsked.warnings[0]?.message).toContain("Add 'marketing' to the banner's `categories`");

    const none = lintSpace(spaceWith(map));
    expect(none.warnings.map(issue => issue.code)).toEqual(['consent-not-asked']);
    expect(none.warnings[0]?.message).toContain('the space has no cookie banner');
  });
});
