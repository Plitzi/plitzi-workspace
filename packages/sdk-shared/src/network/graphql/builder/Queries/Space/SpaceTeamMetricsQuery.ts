import type { TeamMetrics } from '../../../../../notifications/types';

export type TSpaceTeamMetricsQuery = { SpaceTeamMetrics: TeamMetrics };

/** How the team works on the space over the last 30 days. */
const SpaceTeamMetricsQuery = /* GraphQL */ `
  query SpaceTeamMetricsQuery {
    SpaceTeamMetrics {
      resolveHours
      resolvedThreads
      openByPage {
        pageId
        open
      }
      agentThreads
      reviewHours
      approvedReviews
    }
  }
`;

export default SpaceTeamMetricsQuery;
