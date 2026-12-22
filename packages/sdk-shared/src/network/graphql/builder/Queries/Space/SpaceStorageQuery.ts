import type { SpaceStorage } from '../../../../../types';

/** Null where the deployment keeps no server code. */
export type TSpaceStorageQuery = { SpaceStorage: SpaceStorage | null };

const SpaceStorageQuery = /* GraphQL */ `
  query SpaceStorageQuery {
    SpaceStorage {
      used
      included
      plan
      parts {
        kind
        bytes
      }
      more {
        requires
        included
        upgradeUrl
      }
      closesAt
      closed
    }
  }
`;

export default SpaceStorageQuery;
