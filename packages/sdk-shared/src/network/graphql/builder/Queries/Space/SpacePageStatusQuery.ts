import type { PageReviewStatus } from '../../../../../reviews/types';

export type TSpacePageStatus = { environment: string; pages: { pageId: string; status: PageReviewStatus }[] };

export type TSpacePageStatusQuery = { SpacePageStatus: TSpacePageStatus };

/** Where each page of the draft stands toward an environment: approved, in review, or changed since. */
const SpacePageStatusQuery = /* GraphQL */ `
  query SpacePageStatusQuery($environment: String) {
    SpacePageStatus(environment: $environment) {
      environment
      pages {
        pageId
        status
      }
    }
  }
`;

export default SpacePageStatusQuery;
