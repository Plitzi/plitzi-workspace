import { describe, expect, it } from 'vitest';

import { reviewRead } from './read';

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
