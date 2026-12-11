import type { ReviewLink } from '../../../../../comments/review';

export type TSpaceReviewLinksQuery = { SpaceReviewLinks: ReviewLink[] };

/** The space's review links still open, the latest made first. */
const SpaceReviewLinksQuery = /* GraphQL */ `
  query SpaceReviewLinksQuery {
    SpaceReviewLinks {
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
`;

export default SpaceReviewLinksQuery;
