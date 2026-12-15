import { REVIEW_FIELDS } from './reviewFields';

import type { TCollaborationTool } from './SpaceCommentsQuery';
import type { CommentPerson } from '../../../../../comments/types';
import type { ReviewPolicy, VersionReview } from '../../../../../reviews/types';

/**
 * A space's version reviews, the latest asked first; what each environment's publishing takes; who may approve; and
 * whether the space's plans enforce those approvals (`gate`).
 */
export type TSpaceReviews = {
  viewerId: number | null;
  reviews: VersionReview[];
  policies: ReviewPolicy[];
  approvers: CommentPerson[];
  gate: TCollaborationTool;
};

export type TSpaceReviewsQuery = { SpaceReviews: TSpaceReviews };

const SpaceReviewsQuery = /* GraphQL */ `
  query SpaceReviewsQuery($environment: String, $branch: String, $revision: Int) {
    SpaceReviews(environment: $environment branch: $branch, revision: $revision) {
      viewerId
      reviews {
        ${REVIEW_FIELDS}
      }
      policies { environment approvals client }
      approvers { userId name }
      gate { included requires upgradeUrl }
    }
  }
`;

export default SpaceReviewsQuery;
