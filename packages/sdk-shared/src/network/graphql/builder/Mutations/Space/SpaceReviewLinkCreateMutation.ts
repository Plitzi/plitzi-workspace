import type { ReviewLinkMade } from '../../../../../comments/review';

export type TSpaceReviewLinkCreateMutation = ReviewLinkMade;

/** A review link made for a client: its address, shown this once. */
const SpaceReviewLinkCreateMutation = /* GraphQL */ `
  mutation SpaceReviewLinkCreateMutation($label: String!) {
    SpaceReviewLinkCreate(label: $label) {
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
      }
    }
  }
`;

export default SpaceReviewLinkCreateMutation;
