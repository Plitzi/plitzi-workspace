import { afterEach, describe, expect, it } from 'vitest';

import {
  consentCookieName,
  consentFromCookies,
  consentSource,
  decideConsent,
  decodeConsent,
  encodeConsent,
  grantConsent,
  readConsent,
  writeConsent
} from './consent';

const NOW = Date.UTC(2026, 10, 30, 12);

afterEach(() => {
  document.cookie = 'plitzi_7_consent=;path=/;max-age=0';
});

describe('consent', () => {
  it('grants every category offered, none, or the ones picked among them', () => {
    expect(decideConsent('all', ['analytics', 'marketing'], [], NOW).granted).toEqual(['analytics', 'marketing']);
    expect(decideConsent('necessary', ['analytics', 'marketing'], ['analytics'], NOW).granted).toEqual([]);
    // A category the site does not offer is not granted by picking it.
    expect(decideConsent('custom', ['analytics'], ['marketing', 'analytics'], NOW).granted).toEqual(['analytics']);
  });

  it('keeps a decision in a few bytes, and reads back what it wrote', () => {
    const decision = decideConsent(
      'custom',
      ['preferences', 'analytics', 'marketing'],
      ['marketing', 'analytics'],
      NOW
    );

    expect(encodeConsent(decision)).toBe(`1.c.${String(NOW / 1000)}.sm`);
    expect(decodeConsent(encodeConsent(decision))).toEqual(decision);
  });

  /** A cookie is the visitor's to edit: anything but a decision this format wrote is no answer, and they are asked. */
  it('reads no decision out of a value it did not write', () => {
    for (const value of [undefined, '', 'yes', '2.a.1.p', '1.x.1.p', '1.a.soon.p', '1.a.1.pz', '1.a.1.p.extra']) {
      expect(decodeConsent(value)).toBeUndefined();
    }
  });

  it('publishes nothing granted but what is necessary until the visitor decides', () => {
    expect(consentSource(undefined)).toEqual({
      decided: false,
      choice: '',
      necessary: true,
      preferences: false,
      analytics: false,
      marketing: false
    });
    expect(consentSource(decideConsent('all', ['analytics'], [], NOW))).toMatchObject({
      decided: true,
      choice: 'all',
      analytics: true,
      marketing: false
    });
  });

  it('grants one more category from a placeholder, keeping the rest', () => {
    const before = decideConsent('custom', ['analytics', 'marketing'], ['analytics'], NOW);

    expect(grantConsent(before, 'marketing', NOW).granted).toEqual(['analytics', 'marketing']);
    expect(grantConsent(undefined, 'marketing', NOW)).toEqual({
      choice: 'custom',
      granted: ['marketing'],
      at: NOW / 1000
    });
  });

  it('names the cookie per space and per port, and the server reads what the page wrote', () => {
    expect(consentCookieName(7, 'acme.plitzi.app')).toBe('plitzi_7_consent');
    expect(consentCookieName(7, 'localhost:4000')).toBe('plitzi_7_consent_4000');

    const decision = decideConsent('all', ['analytics'], [], NOW);
    expect(writeConsent('plitzi_7_consent', decision)).toBe('written');
    expect(readConsent('plitzi_7_consent')).toEqual(decision);
    expect(consentFromCookies(`theme=dark; plitzi_7_consent=${encodeConsent(decision)}`, 'plitzi_7_consent')).toEqual(
      decision
    );
  });
});
