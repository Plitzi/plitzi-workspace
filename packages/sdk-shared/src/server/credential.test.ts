import { describe, expect, it } from 'vitest';

import { withServerCredential } from './credential';

describe('a call to the page’s server endpoints', () => {
  it('names the space with the page’s key, keeping what it sent', () => {
    expect(
      withServerCredential('render-key', { method: 'POST', headers: { 'Content-Type': 'application/json' } })
    ).toEqual({ method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer render-key' } });
  });

  // The page's own server names its space by its host: the call goes as it was written.
  it('is left as it is with no key', () => {
    const init = { credentials: 'include' as const };

    expect(withServerCredential(undefined, init)).toBe(init);
  });
});
