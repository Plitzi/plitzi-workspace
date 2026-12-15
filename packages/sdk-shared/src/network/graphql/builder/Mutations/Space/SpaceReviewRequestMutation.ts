import { REVIEW_FIELDS } from '../../Queries/Space/reviewFields';

import type { VersionReview } from '../../../../../reviews/types';

export type TSpaceReviewRequestMutation = VersionReview;

/** A snapshot put to review, asked of people who may publish it. */
const SpaceReviewRequestMutation = /* GraphQL */ `
  mutation SpaceReviewRequestMutation($environment: String!, $branch: String, $revision: Int!, $reviewers: [Int!]!, $note: String) {
    SpaceReviewRequest(environment: $environment branch: $branch, revision: $revision, reviewers: $reviewers, note: $note) {
      ${REVIEW_FIELDS}
    }
  }
`;

export default SpaceReviewRequestMutation;
