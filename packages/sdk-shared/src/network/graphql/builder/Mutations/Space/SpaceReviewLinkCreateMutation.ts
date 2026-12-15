import type { ReviewLink } from '../../../../../comments/review';

export type TSpaceReviewLinkCreateMutation = ReviewLink;

/**
 * A review link made for a client — to the draft, to a branch as it is now, or to a version put to review — with the
 * address to hand them.
 */
const SpaceReviewLinkCreateMutation = /* GraphQL */ `
  mutation SpaceReviewLinkCreateMutation($label: String!, $reviewId: String, $branch: String) {
    SpaceReviewLinkCreate(label: $label, reviewId: $reviewId, branch: $branch) {
      id
      label
      createdBy {
        userId
        name
      }
      createdAt
      lastUsedAt
      reviewId
      branch
      url
      threads
      messages
    }
  }
`;

export default SpaceReviewLinkCreateMutation;
