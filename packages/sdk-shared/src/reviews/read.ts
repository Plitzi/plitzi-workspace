import { branchNameOf, isBranchDocumentsKey } from '../branches';

import type { VersionReview } from './types';

/** A version under review as people and agents say it: an environment's revision, or a branch of it at its change. */
export type ReviewedVersion = { environment: string; branch?: string; revision: number };

/**
 * The version a review keeps, said as its readers say it. A branch's review is kept under its documents' key
 * (`branch:<name>`), which is never an environment: said as `main` — the environment a branch is made from — and the
 * branch apart.
 */
export const reviewedVersionOf = ({
  environment,
  revision
}: {
  environment: string;
  revision: number;
}): ReviewedVersion =>
  isBranchDocumentsKey(environment)
    ? { environment: 'main', branch: branchNameOf(environment), revision }
    : { environment, revision };

/** A version under review in a line, for a message, a notice or a log: `production r12`, `the branch spring-menu at change 4`. */
export const reviewVersionLine = ({ environment, branch, revision }: ReviewedVersion): string =>
  branch === undefined ? `${environment} r${String(revision)}` : `the branch ${branch} at change ${String(revision)}`;

/**
 * A review as a client of the platform reads it — the CLI, an agent: what it is of said as an environment and, apart,
 * a branch of it.
 */
export type ReviewRead = Omit<VersionReview, 'environment'> & ReviewedVersion;

/** A review said as its client reads it: a branch's, of `main`, by name. */
export const reviewRead = (review: VersionReview): ReviewRead => ({ ...review, ...reviewedVersionOf(review) });
