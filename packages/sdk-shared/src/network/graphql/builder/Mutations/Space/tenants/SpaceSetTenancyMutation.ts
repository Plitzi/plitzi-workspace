import type { SpaceTenancy } from '../../../../../../types';

export type TSpaceSetTenancyMutation = { SpaceSetTenancy: SpaceTenancy };

const SpaceSetTenancyMutation = /* GraphQL */ `
  mutation SpaceSetTenancyMutation(
    $enabled: Boolean!
    $addressing: [String!]!
    $required: Boolean!
    $servesEnvironment: String
    $servesRevision: Int
  ) {
    SpaceSetTenancy(
      enabled: $enabled
      addressing: $addressing
      required: $required
      servesEnvironment: $servesEnvironment
      servesRevision: $servesRevision
    ) {
      enabled
      addressing
      required
      servesEnvironment
      servesRevision
      store
      spaceHost
      accounts {
        enabled
        store
        mailCredential
      }
    }
  }
`;

export default SpaceSetTenancyMutation;
