import { describe, expect, it } from 'vitest';

import { designServed, versionServed } from './versionServed';

import type { SpaceRevision } from '@plitzi/sdk-shared';

const version: SpaceRevision = { environment: 'production', revision: 7 };

describe('the version a request’s server half is read at', () => {
  it('is what its place serves, and the draft where the request says nothing', () => {
    expect(versionServed({ environment: 'staging', revision: 3 })).toEqual({ environment: 'staging', revision: 3 });
    expect(versionServed(undefined)).toEqual({ environment: 'main', revision: 0 });
    expect(versionServed({}, 'production')).toEqual({ environment: 'production', revision: 0 });
  });

  it('is the one being tried, whatever place it is tried in', () => {
    expect(versionServed({ environment: 'main', revision: 0, version })).toEqual(version);
  });
});

describe('where a server element is read without the page’s documents', () => {
  it('is the page’s place, a branch’s design included', () => {
    expect(designServed({ environment: 'main', revision: 0, branch: 'menu' })).toEqual({
      place: { environment: 'main', branch: 'menu' },
      revision: 0
    });
    expect(designServed(undefined)).toEqual({ place: { environment: 'main' }, revision: 0 });
  });

  it('is the version being tried, as what it calls is', () => {
    expect(designServed({ environment: 'main', revision: 0, version })).toEqual({
      place: { environment: 'production' },
      revision: 7
    });
  });
});
