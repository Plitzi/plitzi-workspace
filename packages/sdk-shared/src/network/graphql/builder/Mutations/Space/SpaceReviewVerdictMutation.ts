import { REVIEW_FIELDS } from '../../Queries/Space/reviewFields';

import type { VersionReview } from '../../../../../reviews/types';

export type TSpaceReviewVerdictMutation = VersionReview;

/** A version approved, or sent back with what should change, by someone who may publish it. */
const SpaceReviewVerdictMutation = /* GraphQL */ `
  mutation SpaceReviewVerdictMutation($reviewId: String!, $verdict: String!, $note: String) {
    SpaceReviewVerdict(reviewId: $reviewId, verdict: $verdict, note: $note) {
      ${REVIEW_FIELDS}
    }
  }
`;

export default SpaceReviewVerdictMutation;
