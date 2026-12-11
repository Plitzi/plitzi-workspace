import type { Follow } from '../../../../../notifications/types';

export type TSpaceFollowsQuery = { SpaceFollows: Follow[] };

/** What the reader follows or muted on this space. */
const SpaceFollowsQuery = /* GraphQL */ `
  query SpaceFollowsQuery {
    SpaceFollows {
      target {
        kind
        id
      }
      mode
    }
  }
`;

export default SpaceFollowsQuery;
