import { describe, expect, it } from 'vitest';

import { cookieOf, cookiesOf } from './cookies';
import { readCookies } from './credentials';
import { readDraftToken } from './previewToken';

import type { SSRRequest } from '../types';

describe('cookiesOf', () => {
  it('leaves out a cookie that does not decode, and reads the rest', () => {
    expect(cookiesOf('promo=50%; session=a%20b; broken=%E0%A4%A; flag')).toEqual({ session: 'a b' });
  });

  it('keeps the first of two with one name', () => {
    expect(cookieOf('a=1; a=2', 'a')).toBe('1');
  });

  it('answers nothing for a name that is not there, one of every object too', () => {
    expect(cookieOf('a=1', 'toString')).toBeUndefined();
    expect(cookieOf(undefined, 'a')).toBeUndefined();
  });

  // One cookie a script of the site wrote badly answered 500 on every address of every host.
  it('never throws on what a visitor sends, whoever reads it', () => {
    const headers = { cookie: 'promo=50%; plitzi_draft=%' };
    const request = { headers, query: {} } as unknown as SSRRequest; // the fields it reads

    expect(readCookies({ headers, hostname: 'x.test' })).toEqual({});
    expect(readDraftToken(request)).toBeUndefined();
  });
});
