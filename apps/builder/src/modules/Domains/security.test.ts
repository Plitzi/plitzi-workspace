import { describe, expect, it } from 'vitest';

import {
  contentSecurityOfForm,
  domainSecurityWords,
  framingSitesOf,
  headerRowsOf,
  headerRowsProblem,
  headersOfRows,
  reportsOn
} from './security';

import type { SpaceDomainSecurity } from '@plitzi/sdk-shared';

const security = (extra: Partial<SpaceDomainSecurity> = {}): SpaceDomainSecurity => ({
  hsts: 'host',
  cspMode: null,
  frameAncestors: [],
  contentSecurity: {},
  headers: {},
  ...extra
});

describe('a domain’s security', () => {
  it('is said in a line: whose policy, its https, who frames it, and what of its own it has', () => {
    expect(domainSecurityWords(security())).toBe(
      'Plitzi’s default CSP mode · always https · framed only by your own domains'
    );
    expect(
      domainSecurityWords(
        security({
          hsts: 'off',
          cspMode: 'enforce',
          frameAncestors: ['https://a.test'],
          contentSecurity: { 'img-src': ['data:'], upgradeInsecureRequests: true },
          headers: { 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'origin' }
        })
      )
    ).toBe(
      'A CSP mode of its own · not always https · framed by 1 other site too · a Content-Security-Policy of its own · 2 headers of its own'
    );
    // Upgrading http requests is no list of sources: alone, the policy is still Plitzi's.
    expect(domainSecurityWords(security({ contentSecurity: { upgradeInsecureRequests: true } }))).not.toContain(
      'Content-Security-Policy of its own'
    );
  });

  it('takes sites and sources as people write them: on lines, with commas or spaces', () => {
    expect(framingSitesOf(' https://a.test,\n\nhttps://b.test https://c.test ')).toEqual([
      'https://a.test',
      'https://b.test',
      'https://c.test'
    ]);
    expect(contentSecurityOfForm({ 'img-src': 'data:, blob:', 'font-src': '  ' }, false)).toEqual({
      'img-src': ['data:', 'blob:']
    });
    expect(contentSecurityOfForm({}, true)).toEqual({ upgradeInsecureRequests: true });
  });

  it('counts only the reports of its own pages, and none of an address that is not one', () => {
    const pages = ['https://shop.test/a', 'https://www.shop.test/', 'about:blank', 'not an address'];

    expect(
      reportsOn(
        pages.map(page => ({ page })),
        'shop.test'
      )
    ).toEqual([{ page: 'https://shop.test/a' }]);
  });
});

describe('a domain’s own headers', () => {
  it('are read into rows and back, an empty row left out', () => {
    const headers = { 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'origin' };
    const rows = headerRowsOf(headers);

    expect(headersOfRows([...rows, { id: 9, name: ' ', value: '' }])).toEqual(headers);
    expect(headerRowsProblem([...rows, { id: 9, name: ' ', value: '' }])).toBeUndefined();
  });

  it('say what would not be kept as it reads', () => {
    expect(headerRowsProblem([{ id: 1, name: '', value: 'noindex' }])).toContain('no header name');
    expect(
      headerRowsProblem([
        { id: 1, name: 'X-A', value: '1' },
        { id: 2, name: ' x-a ', value: '2' }
      ])
    ).toContain('“x-a” is there twice');
  });
});
