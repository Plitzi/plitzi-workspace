import { branchNameOf, isBranchDocumentsKey, workingPlaceOf } from '../branches';

/** A version under review as people and agents say it: an environment's revision, or a branch of it at its change. */
export type ReviewedVersion = { environment: string; branch?: string; revision: number };

/**
 * The version a review keeps, read back at the storage boundary: a branch's review is kept under its documents' key
 * (`branch:<name>`), said as the environment the branch was made from and the branch apart.
 */
export const reviewedVersionOf = ({
  environment,
  revision
}: {
  environment: string;
  revision: number;
}): ReviewedVersion =>
  isBranchDocumentsKey(environment)
    ? { ...workingPlaceOf(environment), branch: branchNameOf(environment), revision }
    : { environment, revision };

/** A version under review in a line, for a message, a notice or a log: `production r12`, `the branch spring-menu at change 4`. */
export const reviewVersionLine = ({ environment, branch, revision }: ReviewedVersion): string =>
  branch === undefined ? `${environment} r${String(revision)}` : `the branch ${branch} at change ${String(revision)}`;
