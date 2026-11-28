import { describe, expect, it } from 'vitest';

import { currentUrl, offSiteTarget, returnTo, withRedirect } from './redirects';

const at = (href: string): Location => {
  const url = new URL(href);

  // The parts of a Location the redirects read; the rest (assign, reload…) is a browser's and never called here.
  return {
    href,
    protocol: url.protocol,
    host: url.host,
    hostname: url.hostname,
    pathname: url.pathname,
    search: url.search
  } as Location;
};

// encore-10: signing in on /sign-in?next=/rooms sent the visitor home — the page's rule fired as the login succeeded.
describe('a visitor signed in on a page for signed-out visitors', () => {
  it('goes back to the redirect its address carries, as withRedirect gave it', () => {
    const sent = withRedirect('/sign-in', 'https://encore.plitzi.app/rooms?x=1#live');
    expect(returnTo(at(`https://encore.plitzi.app${sent}`))).toBe('/rooms?x=1#live');
    expect(returnTo(at('https://encore.plitzi.app/sign-in?redirect=%2Frooms'))).toBe('/rooms');
  });

  it('never leaves the site for it, and has no answer without one', () => {
    expect(returnTo(at('https://encore.plitzi.app/sign-in?redirect=https%3A%2F%2Fevil.example%2F'))).toBeUndefined();
    expect(returnTo(at('https://encore.plitzi.app/sign-in?redirect=%2F%2Fevil.example%2F'))).toBeUndefined();
    expect(returnTo(at('https://encore.plitzi.app/sign-in'))).toBeUndefined();
  });
});

// A signed-in visitor sent by an app to the shared sign-in was sent on with the sign-in's own address: the app was lost.
describe('an off-site redirect', () => {
  const vet = 'https://api.plitzi.com/auth/continue?fallback=https%3A%2F%2Fauth.plitzi.com%2Faccount';

  it('carries where a signed-in visitor was going, from the address of the page they are sent off', () => {
    expect(
      offSiteTarget(vet, at('https://auth.plitzi.com/?redirect=https%3A%2F%2Fapp.plitzi.com%2F'), 'signedIn')
    ).toBe(`${vet}&redirect=https%3A%2F%2Fapp.plitzi.com%2F`);
    expect(offSiteTarget(vet, at('https://auth.plitzi.com/'), 'signedIn')).toBe(vet);
  });

  it('carries the page a visitor sent to sign in asked for, and keeps a redirect the space wrote', () => {
    expect(offSiteTarget('https://auth.plitzi.com/', at('https://encore.plitzi.app/rooms?x=1'), 'signedOut')).toBe(
      'https://auth.plitzi.com/?redirect=https%3A%2F%2Fencore.plitzi.app%2Frooms%3Fx%3D1'
    );
    expect(
      offSiteTarget('https://auth.plitzi.com/?redirect=%2Fhome', at('https://encore.plitzi.app/rooms'), 'signedOut')
    ).toBe('https://auth.plitzi.com/?redirect=%2Fhome');
  });

  // Signed out on the page by their own hand: sent back to it, they were only sent to sign in again, without end.
  it('carries nowhere for a visitor who signed out on the page, and keeps a redirect the space wrote', () => {
    expect(offSiteTarget('https://auth.plitzi.com/', at('https://encore.plitzi.app/rooms?x=1'), 'signedOutHere')).toBe(
      'https://auth.plitzi.com/'
    );
    expect(
      offSiteTarget('https://auth.plitzi.com/?redirect=%2Fhome', at('https://encore.plitzi.app/rooms'), 'signedOutHere')
    ).toBe('https://auth.plitzi.com/?redirect=%2Fhome');
  });
});

// A business's page under its path (`/lola`, RFC 0035): sent to sign in at `/account` and back to `/manage`, it lost the
// path and landed on the product's own pages. The router reads inside its base; an address carries it.
describe('a space served under a path', () => {
  const routed = (pathname: string, search = ''): Location =>
    ({ protocol: 'https:', host: 'turnero.example', hostname: 'turnero.example', pathname, search }) as Location; // A router's location: no href, its path inside the base.

  it('says the whole address it was asked at, base and all', () => {
    expect(withRedirect('/account', currentUrl(routed('/manage'), '/lola'))).toBe(
      '/account?redirect=https%3A%2F%2Fturnero.example%2Flola%2Fmanage'
    );
  });

  it('goes back inside the base, never through it twice', () => {
    const back = routed('/account', '?redirect=https%3A%2F%2Fturnero.example%2Flola%2Fmanage');
    expect(returnTo(back, '/lola')).toBe('/manage');
    expect(returnTo(routed('/account', '?redirect=%2Flola'), '/lola')).toBe('/');
  });
});
