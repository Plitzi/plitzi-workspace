import { describe, expect, it } from 'vitest';

import { reviewRead, reviewVersionLine, reviewedVersionOf } from './read';

import type { VersionReview } from './types';

const review = (environment: string) => ({ id: 'r1', environment, revision: 3 }) as unknown as VersionReview;

describe('a review as its client reads it', () => {
  it('says a branch’s review as the branch, of main — never its documents’ key as an environment', () => {
    expect(reviewRead(review('branch:spring-menu'))).toMatchObject({ environment: 'main', branch: 'spring-menu' });
  });

  it('says a snapshot’s review as its environment alone', () => {
    expect(reviewRead(review('production'))).toEqual({ id: 'r1', environment: 'production', revision: 3 });
  });
});

// A notice of a branch's review read "A review of branch:spring-menu r3 was asked for".
describe('a reviewed version in a line', () => {
  it('says a branch at its change, by name', () => {
    expect(reviewVersionLine(reviewedVersionOf({ environment: 'branch:spring-menu', revision: 3 }))).toBe(
      'the branch spring-menu at change 3'
    );
  });

  it('says a snapshot as its environment’s revision', () => {
    expect(reviewVersionLine(reviewedVersionOf({ environment: 'production', revision: 12 }))).toBe('production r12');
  });
});
