import { branchNameOf, isBranchDocumentsKey } from '../branches';

import type { VersionReview } from './types';

/**
 * A review as a client of the platform reads it — the CLI, an agent: what it is of said as an environment and, apart,
 * a branch of it. A branch's review is kept under its documents' key (`branch:<name>`), which is never an environment.
 */
export type ReviewRead = Omit<VersionReview, 'environment'> & { environment: string; branch?: string };

/** A review said as its client reads it: a branch's, of `main`, by name. */
export const reviewRead = (review: VersionReview): ReviewRead =>
  isBranchDocumentsKey(review.environment)
    ? { ...review, environment: 'main', branch: branchNameOf(review.environment) }
    : review;
