import { describe, expect, it } from 'vitest';

import {
  checkContentSecurity,
  checkResponseHeaders,
  contentSecurityDirectives,
  mergeContentSecurity,
  mergeResponseHeaders
} from './responseSecurity';

describe('checkContentSecurity', () => {
  it('keeps each kind’s sources once, and leaves an empty kind out', () => {
    expect(
      checkContentSecurity({
        'img-src': ['https://cdn.example.com', 'data:', ' https://cdn.example.com '],
        'connect-src': ['wss://live.example.com', '*.api.example.com'],
        'font-src': [],
        'style-src': ["'unsafe-inline'"],
        upgradeInsecureRequests: true
      })
    ).toEqual({
      ok: true,
      value: {
        'img-src': ['https://cdn.example.com', 'data:'],
        'connect-src': ['wss://live.example.com', '*.api.example.com'],
        'style-src': ["'unsafe-inline'"],
        upgradeInsecureRequests: true
      }
    });
  });

  it('refuses scripts, a kind it does not know and a source that is none, saying what to write', () => {
    const checked = checkContentSecurity({
      'script-src': ['https://cdn.example.com'],
      'object-src': ["'none'"],
      'img-src': ['https://cdn.example.com; script-src *', "'unsafe-inline'"],
      upgradeInsecureRequests: 'yes'
    });

    expect(checked.ok).toBe(false);
    expect(checked.ok ? [] : checked.problems).toEqual([
      "script-src is not listed: a page's scripts are trusted by its nonce, and what they load by 'strict-dynamic'",
      'object-src is not a kind of content: one of connect-src, img-src, font-src, style-src, media-src, frame-src, worker-src, manifest-src, form-action',
      expect.stringContaining('img-src: https://cdn.example.com; script-src * is not a source: write an address'),
      "img-src: 'unsafe-inline' is not one img-src takes",
      'upgradeInsecureRequests is true or false'
    ]);
  });
});

describe('checkResponseHeaders', () => {
  it('keeps the owner’s headers as written', () => {
    expect(checkResponseHeaders({ 'Referrer-Policy': ' no-referrer ', 'X-Robots-Tag': 'noindex' })).toEqual({
      ok: true,
      value: { 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex' }
    });
  });

  // Each has a setting of its own, or is the server's to say: set here, it would undo what that setting promises.
  it('refuses a header something else sets, naming what does, and one that breaks a response', () => {
    const checked = checkResponseHeaders({
      'Content-Security-Policy': "default-src 'self'",
      'strict-transport-security': 'max-age=0',
      'Set-Cookie': 'a=b',
      'X-Bad': 'one\r\nInjected: yes',
      'Bad Name': 'x',
      'X-Empty': ' '
    });

    expect(checked.ok ? [] : checked.problems).toEqual([
      'Content-Security-Policy is not set here: it is set by the script policy and the content sources (contentSecurity)',
      'strict-transport-security is not set here: it is set by the domain’s https setting (hsts)',
      'Set-Cookie is not set here: it is set by the server for the sessions it keeps',
      "X-Bad's value is one line of 1024 characters at most",
      'Bad Name is not a header name: letters, digits and - (X-Robots-Tag)',
      'X-Empty needs a value'
    ]);
  });

  it('refuses one header listed twice in two cases', () => {
    expect(checkResponseHeaders({ 'X-A': '1', 'x-a': '2' })).toEqual({ ok: false, problems: ['x-a is listed twice'] });
  });
});

describe('merging the server’s and a host’s', () => {
  it('lists both sources of a kind, and lets a host’s header replace the server’s', () => {
    expect(
      mergeContentSecurity(
        { 'img-src': ['https://a.example'] },
        { 'img-src': ['https://b.example'], upgradeInsecureRequests: true }
      )
    ).toEqual({ 'img-src': ['https://a.example', 'https://b.example'], upgradeInsecureRequests: true });
    expect(mergeResponseHeaders({ 'Referrer-Policy': 'no-referrer' }, { 'referrer-policy': 'same-origin' })).toEqual({
      'referrer-policy': 'same-origin'
    });
  });
});

describe('contentSecurityDirectives', () => {
  it('lists the address itself with each kind’s sources, unless it lists none', () => {
    expect(
      contentSecurityDirectives({
        'img-src': ['https://cdn.example.com'],
        'frame-src': ["'none'"],
        upgradeInsecureRequests: true
      })
    ).toEqual({ listed: ["img-src 'self' https://cdn.example.com", "frame-src 'none'"], upgrade: true });
  });
});
