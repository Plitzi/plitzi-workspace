import { describe, expect, it } from 'vitest';

import { siteAddressesInCss, siteAddressIn } from './siteOrigin';

const ORIGIN = 'https://pizarra.plitzi.app';

describe('a space’s files on another host', () => {
  it('puts the space’s host in front of what its functions serve, and of nothing else', () => {
    expect(siteAddressIn(ORIGIN, '/fn/brand/mark.svg')).toBe(`${ORIGIN}/fn/brand/mark.svg`);
    expect(siteAddressIn(ORIGIN, '/fnord.png')).toBe('/fnord.png');
    expect(siteAddressIn(ORIGIN, 'https://cdn.example.com/fn/a.png')).toBe('https://cdn.example.com/fn/a.png');
    expect(siteAddressIn(ORIGIN, '')).toBe('');
  });

  it('changes nothing on the space’s own host', () => {
    expect(siteAddressIn('', '/fn/brand/mark.svg')).toBe('/fn/brand/mark.svg');
    expect(siteAddressesInCss('', 'a{background:url(/fn/a.png)}')).toBe('a{background:url(/fn/a.png)}');
  });

  it('does it in a stylesheet, however the address is quoted', () => {
    expect(siteAddressesInCss(ORIGIN, `a{background:url(/fn/a.png),url("/fn/b.png")}b{mask:url('/c.svg')}`)).toBe(
      `a{background:url(${ORIGIN}/fn/a.png),url("${ORIGIN}/fn/b.png")}b{mask:url('/c.svg')}`
    );
  });
});
