import type { PageReviewStatus } from '../../../../../reviews/types';

export type TSpacePageStatus = {
  environment: string;
  pages: { pageId: string; status: PageReviewStatus }[];
  /** The latest approved review the pages stand toward, and the one asked after it, still waiting. */
  approvedReviewId?: string | null;
  pendingReviewId?: string | null;
};

export type TSpacePageStatusQuery = { SpacePageStatus: TSpacePageStatus };

/** Where each page of the draft stands toward an environment: approved, in review, or changed since. */
const SpacePageStatusQuery = /* GraphQL */ `
  query SpacePageStatusQuery($environment: String) {
    SpacePageStatus(environment: $environment) {
      environment
      approvedReviewId
      pendingReviewId
      pages {
        pageId
        status
      }
    }
  }
`;

export default SpacePageStatusQuery;
