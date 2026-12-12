import type { ReviewLink } from '../../../../../comments/review';

export type TSpaceReviewLinkCreateMutation = ReviewLink;

/** A review link made for a client — to the draft, or to a version put to review — with the address to hand them. */
const SpaceReviewLinkCreateMutation = /* GraphQL */ `
  mutation SpaceReviewLinkCreateMutation($label: String!, $reviewId: String) {
    SpaceReviewLinkCreate(label: $label, reviewId: $reviewId) {
      id
      label
      createdBy {
        userId
        name
      }
      createdAt
      lastUsedAt
      reviewId
      url
      threads
      messages
    }
  }
`;

export default SpaceReviewLinkCreateMutation;
