import type { ReviewLinkMade } from '../../../../../comments/review';

export type TSpaceReviewLinkCreateMutation = ReviewLinkMade;

/** A review link made for a client — to the draft, or to a version put to review — its address shown this once. */
const SpaceReviewLinkCreateMutation = /* GraphQL */ `
  mutation SpaceReviewLinkCreateMutation($label: String!, $reviewId: String) {
    SpaceReviewLinkCreate(label: $label, reviewId: $reviewId) {
      url
      link {
        id
        label
        createdBy {
          userId
          name
        }
        createdAt
        lastUsedAt
        reviewId
      }
    }
  }
`;

export default SpaceReviewLinkCreateMutation;
