import { describe, expect, it } from 'vitest';

import { cspAdvice, fromExtension } from './cspAdvice';

const violation = (given: Partial<Parameters<typeof cspAdvice>[0]> = {}): Parameters<typeof cspAdvice>[0] => ({
  page: 'https://shop.example/cart?token=secret',
  blocked: 'wasm-eval',
  directive: 'script-src',
  source: 'https://shop.example/sdk-plugins/assistant@1.0.0/index.js?v=2:135',
  sample: '',
  disposition: 'report',
  ...given
});

describe('a refusal of the pages’ security policy, as what to change', () => {
  it('names the script, the page without its query, and the option that allows it', () => {
    const { message, at, fix, code } = cspAdvice(violation());

    expect(code).toBe('csp-would-refuse');
    expect(message).toContain('does not allow a script that runs WebAssembly. It works today');
    expect(at).toBe('/sdk-plugins/assistant@1.0.0/index.js:135, on /cart');
    expect(fix).toContain(`security: { contentSecurity: { 'script-src': ["'wasm-unsafe-eval'"] } }`);
  });

  // One browser, one page load: the same thing said with the script's address and with a line number alone.
  it('is one thing whether the browser says the script or not', () => {
    const unsaid = cspAdvice(violation({ source: '135' }));

    expect(unsaid.subject).toBe(cspAdvice(violation()).subject);
    expect(unsaid).not.toHaveProperty('at');
  });

  it('lists the site a file comes from, one thing for all its files', () => {
    const first = cspAdvice(violation({ directive: 'script-src-elem', blocked: 'https://cdn.example/a.js' }));
    const second = cspAdvice(violation({ directive: 'script-src-elem', blocked: 'https://cdn.example/b.js?x=1' }));

    expect(first.fix).toContain(`'script-src': ["https://cdn.example"]`);
    expect(first.fix).toContain('name every site they come from');
    expect(second.subject).toBe(first.subject);
    expect(cspAdvice(violation({ directive: 'img-src', blocked: 'https://cdn.example/a.png' })).fix).toContain(
      `'img-src': ["https://cdn.example"]`
    );
  });

  it('says what to do of each kind no option lists', () => {
    expect(cspAdvice(violation({ blocked: 'inline' })).fix).toContain('No option allows one');
    expect(cspAdvice(violation({ blocked: 'eval' })).fix).toContain("'unsafe-eval'");
    expect(
      cspAdvice(violation({ blocked: 'trusted-types-sink', directive: 'require-trusted-types-for' })).fix
    ).toContain('trustedTypes: false');
    expect(cspAdvice(violation({ blocked: 'https://other.example', directive: 'frame-ancestors' })).fix).toContain(
      'frameOptions'
    );
    expect(cspAdvice(violation({ blocked: 'odd', directive: 'child-src' })).fix).toContain('security.contentSecurity');
  });

  it('says it stopped once the policy is enforced', () => {
    expect(cspAdvice(violation({ disposition: 'enforce' }))).toMatchObject({
      code: 'csp-refused',
      message: "The pages' security policy stopped a script that runs WebAssembly"
    });
  });

  it('is not the site’s when a browser extension did it', () => {
    expect(fromExtension({ source: 'chrome-extension://abc/content.js:3', blocked: 'inline' })).toBe(true);
    expect(fromExtension({ source: '', blocked: 'moz-extension' })).toBe(true);
    expect(fromExtension(violation())).toBe(false);
  });
});
