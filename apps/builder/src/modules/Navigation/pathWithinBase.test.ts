import { describe, expect, it } from 'vitest';

import { pathWithinBase } from './pathWithinBase';

describe('pathWithinBase', () => {
  it("takes the builder's mount off an address the host's router left whole", () => {
    expect(pathWithinBase('/spaces/turnero/update/book', '/spaces/turnero/update')).toBe('/book');
    expect(pathWithinBase('/spaces/turnero/update', '/spaces/turnero/update/')).toBe('/');
  });

  it('leaves an address its own router took the mount off already, and one outside it', () => {
    expect(pathWithinBase('/book', '/spaces/turnero/update')).toBe('/book');
    expect(pathWithinBase('/spaces/turnero/updated', '/spaces/turnero/update')).toBe('/spaces/turnero/updated');
    expect(pathWithinBase('/book', undefined)).toBe('/book');
  });
});
