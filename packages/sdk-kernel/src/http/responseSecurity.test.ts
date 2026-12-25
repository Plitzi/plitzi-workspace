import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';

import { describe, expect, it } from 'vitest';

import {
  checkContentSecurity,
  checkResponseHeaders,
  contentSecurityDirectives,
  mergeContentSecurity,
  mergeResponseHeaders,
  pageScriptDirectives,
  pageStyleDirectives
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

  it('refuses a kind it does not know, a keyword the kind does not take and a source that is none', () => {
    const checked = checkContentSecurity({
      'child-src': ["'none'"],
      'img-src': ['https://cdn.example.com; script-src *', "'unsafe-inline'"],
      'style-src': ["'unsafe-eval'"],
      upgradeInsecureRequests: 'yes'
    });

    expect(checked.ok ? [] : checked.problems).toEqual([
      expect.stringContaining('child-src is not a kind of content: one of script-src, default-src'),
      expect.stringContaining('img-src: https://cdn.example.com; script-src * is not a source: write an address'),
      "img-src: 'unsafe-inline' is not one img-src takes",
      "style-src: 'unsafe-eval' is not one style-src takes",
      'upgradeInsecureRequests is true or false'
    ]);
  });

  // Scripts are granular too: their sources and eval, never 'none', which would stop the page's own.
  it('takes the scripts a page may load and eval for them, and refuses none at all', () => {
    expect(checkContentSecurity({ 'script-src': ['https://www.googletagmanager.com', "'wasm-unsafe-eval'"] })).toEqual({
      ok: true,
      value: { 'script-src': ['https://www.googletagmanager.com', "'wasm-unsafe-eval'"] }
    });
    expect(checkContentSecurity({ 'script-src': ["'none'"] })).toEqual({
      ok: false,
      problems: ["script-src: 'none' would stop the page's own scripts — list the sources it may load besides them"]
    });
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
      'Content-Security-Policy is not set here: it is set by the Content-Security-Policy (cspMode, contentSecurity)',
      'strict-transport-security is not set here: it is set by the domain’s https setting (hsts)',
      'Set-Cookie is not set here: it is set by the server for the sessions it keeps',
      "X-Bad's value is one line of 1024 characters at most",
      'Bad Name is not a header name: letters, digits and - (X-Robots-Tag)',
      'X-Empty needs a value'
    ]);
  });

  // Node throws on one as it is sent, so a value saved with it answered 500 to every request of the domain.
  it('refuses a character a header cannot carry, naming it', () => {
    const checked = checkResponseHeaders({
      'Permissions-Policy': 'geolocation=(“self”)',
      'X-Made-With': 'Hecho con ❤',
      'X-Latin': 'Café'
    });

    expect(checked.ok ? [] : checked.problems).toEqual([
      "Permissions-Policy's value has a “ in it, which a header cannot carry: write plain text, with straight quotes",
      "X-Made-With's value has a ❤ in it, which a header cannot carry: write plain text, with straight quotes"
    ]);
    expect(() => new ServerResponse(new IncomingMessage(new Socket())).setHeader('X-Latin', 'Café')).not.toThrow();
  });

  it('reads a header named as a word every object has as the header it is', () => {
    expect(checkResponseHeaders({ constructor: 'x' })).toEqual({ ok: true, value: { constructor: 'x' } });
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

describe('pageScriptDirectives', () => {
  it('trusts what the page’s own scripts load until scripts are listed', () => {
    expect(pageScriptDirectives('abc', {}, ['https://plugins.example'])).toEqual([
      "script-src 'nonce-abc' 'strict-dynamic' 'unsafe-inline' https:",
      "object-src 'none'",
      "base-uri 'none'"
    ]);
  });

  // A plugin that runs WebAssembly needs one word: as a list it would have stopped what the page's scripts load.
  it('adds a permission alone without making a list of the page’s scripts', () => {
    expect(pageScriptDirectives('abc', { 'script-src': ["'wasm-unsafe-eval'"] }, ['https://plugins.example'])[0]).toBe(
      "script-src 'nonce-abc' 'strict-dynamic' 'unsafe-inline' https: 'wasm-unsafe-eval'"
    );
    expect(pageScriptDirectives('abc', { 'script-src': ["'wasm-unsafe-eval'", 'https://cdn.example'] }, [])[0]).toBe(
      "script-src 'nonce-abc' 'self' 'wasm-unsafe-eval' https://cdn.example"
    );
  });

  // A list instead of 'strict-dynamic': what the server's own scripts load from must be on it, or its plugins stop.
  it('lists the nonce, the address, the server’s own origins and the sources once scripts are listed', () => {
    expect(
      pageScriptDirectives(
        'abc',
        {
          'script-src': ['https://www.googletagmanager.com'],
          'object-src': ['https://player.example'],
          'base-uri': ["'self'"]
        },
        ['https://plugins.example']
      )
    ).toEqual([
      "script-src 'nonce-abc' 'self' https://plugins.example https://www.googletagmanager.com",
      "object-src 'self' https://player.example",
      "base-uri 'self'"
    ]);
  });
});

describe('pageStyleDirectives', () => {
  // The page's template writes styles in the page — its fonts, a tenant's colours — which a bare list refuses.
  it('keeps the page’s own styles, inline ones too, once styles or everything else are listed', () => {
    expect(pageStyleDirectives({}, ['https://plugins.example'])).toEqual([]);
    expect(pageStyleDirectives({ 'style-src': ['https://fonts.googleapis.com'] }, ['https://plugins.example'])).toEqual(
      ["style-src 'self' 'unsafe-inline' https://plugins.example https://fonts.googleapis.com"]
    );
    expect(pageStyleDirectives({ 'default-src': ["'none'"] }, [])).toEqual(["style-src 'self' 'unsafe-inline'"]);
  });
});

describe('a source that would write the policy itself', () => {
  it('refuses a path that ends the directive or the policy, and a word every object has', () => {
    for (const source of ['https://a.com/x;sandbox', 'https://a.com/x,default-src', 'constructor']) {
      const checked = checkContentSecurity({ 'img-src': [source] });

      expect(checked.ok ? [] : checked.problems).toEqual([expect.stringContaining(`${source} is not a source`)]);
    }

    expect(checkContentSecurity({ 'img-src': ['https://a.com/x%3Bsandbox'] }).ok).toBe(true);
  });
});

describe('contentSecurityDirectives', () => {
  it('lists the address itself with each kind’s sources, unless it lists none', () => {
    expect(
      contentSecurityDirectives({
        'script-src': ['https://www.googletagmanager.com'],
        'default-src': ["'none'"],
        'img-src': ['https://cdn.example.com'],
        'frame-src': ["'none'"],
        upgradeInsecureRequests: true
      })
    ).toEqual({
      listed: ["default-src 'none'", "img-src 'self' https://cdn.example.com", "frame-src 'none'"],
      upgrade: true
    });
  });
});
