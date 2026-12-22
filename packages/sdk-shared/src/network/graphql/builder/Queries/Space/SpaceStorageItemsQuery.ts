import type { SpaceStorageItems } from '../../../../../types';

export type TSpaceStorageItemsQuery = { SpaceStorageItems: SpaceStorageItems };

const SpaceStorageItemsQuery = /* GraphQL */ `
  query SpaceStorageItemsQuery {
    SpaceStorageItems {
      items {
        id
        group
        environment
        label
        detail
        at
        heldBy
        place
      }
      files {
        kind
        bytes
        items
      }
    }
  }
`;

export default SpaceStorageItemsQuery;
