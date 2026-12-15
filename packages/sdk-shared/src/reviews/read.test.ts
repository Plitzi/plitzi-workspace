import { describe, expect, it } from 'vitest';

import { reviewVersionLine, reviewedVersionOf } from './read';

// A notice of a branch's review read "A review of branch:spring-menu r3 was asked for".
describe('a reviewed version in a line', () => {
  it('reads a branch’s kept key back as the branch, of main — never as an environment', () => {
    expect(reviewedVersionOf({ environment: 'branch:spring-menu', revision: 3 })).toEqual({
      environment: 'main',
      branch: 'spring-menu',
      revision: 3
    });
  });

  it('says a branch at its change, by name', () => {
    expect(reviewVersionLine(reviewedVersionOf({ environment: 'branch:spring-menu', revision: 3 }))).toBe(
      'the branch spring-menu at change 3'
    );
  });

  it('says a snapshot as its environment’s revision', () => {
    expect(reviewVersionLine(reviewedVersionOf({ environment: 'production', revision: 12 }))).toBe('production r12');
  });
});
