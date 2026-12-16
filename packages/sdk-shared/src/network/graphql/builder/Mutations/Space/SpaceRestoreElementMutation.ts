import type { SchemaRaw } from '../../../../../types';

/** What a restore gave back, what it left out and why, and the schema as it is now stored — `flat` as a list. */
export type TSpaceRestoreElementMutation = {
  updated: string[];
  restored: string[];
  skipped: { id: string; why: string }[];
  schema: SchemaRaw;
};

const SpaceRestoreElementMutation = /* GraphQL */ `
  mutation SpaceRestoreElementMutation(
    $environment: String!
    $branch: String
    $seq: Int!
    $elementId: String!
    $withAncestors: Boolean
  ) {
    SpaceRestoreElement(
      environment: $environment
      branch: $branch
      seq: $seq
      elementId: $elementId
      withAncestors: $withAncestors
    ) {
      updated
      restored
      skipped {
        id
        why
      }
      schema
    }
  }
`;

export default SpaceRestoreElementMutation;
