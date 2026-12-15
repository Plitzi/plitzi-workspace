import type { ReviewLink } from '../../../../../comments/review';

export type TSpaceReviewLinksQuery = { SpaceReviewLinks: ReviewLink[] };

/** The space's review links still open, the latest made first, each with its address and what is on it. */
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
      branch
      url
      threads
      messages
    }
  }
`;

export default SpaceReviewLinksQuery;
