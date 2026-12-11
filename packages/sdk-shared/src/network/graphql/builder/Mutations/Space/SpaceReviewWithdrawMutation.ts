import { REVIEW_FIELDS } from '../../Queries/Space/reviewFields';

import type { VersionReview } from '../../../../../reviews/types';

export type TSpaceReviewWithdrawMutation = VersionReview;

/** A review taken back by whoever asked for it, or who may publish. */
const SpaceReviewWithdrawMutation = /* GraphQL */ `
  mutation SpaceReviewWithdrawMutation($reviewId: String!) {
    SpaceReviewWithdraw(reviewId: $reviewId) {
      ${REVIEW_FIELDS}
    }
  }
`;

export default SpaceReviewWithdrawMutation;
