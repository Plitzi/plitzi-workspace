import { describe, expect, it } from 'vitest';

import { placeServed } from './placeServed';

describe('the place a request is served from', () => {
  // A branch's preview read its environment's design where it was read by the environment alone.
  it('is the deployment’s environment and, apart, the branch it previews', () => {
    expect(placeServed({ environment: 'main', branch: 'menu' })).toEqual({ environment: 'main', branch: 'menu' });
    expect(placeServed({ environment: 'production' })).toEqual({ environment: 'production' });
    expect(placeServed(undefined)).toEqual({ environment: 'main' });
  });
});
