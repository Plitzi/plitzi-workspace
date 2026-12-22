import type { SpaceStorageCleanup } from '../../../../../../types';

export type TSpaceCleanStorageMutation = SpaceStorageCleanup;

/** What was chosen of the space's storage, removed for good — what was put to use meanwhile stays, and is said. */
const SpaceCleanStorageMutation = /* GraphQL */ `
  mutation SpaceCleanStorageMutation($items: [String!]!) {
    SpaceCleanStorage(items: $items) {
      removed
      freed
      kept {
        id
        why
      }
    }
  }
`;

export default SpaceCleanStorageMutation;
