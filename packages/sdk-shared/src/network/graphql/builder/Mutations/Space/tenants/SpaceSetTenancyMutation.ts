import type { SpaceTenancy } from '../../../../../../types';

export type TSpaceSetTenancyMutation = SpaceTenancy;

const SpaceSetTenancyMutation = /* GraphQL */ `
  mutation SpaceSetTenancyMutation(
    $enabled: Boolean!
    $addressing: [String!]!
    $required: Boolean!
    $servesEnvironment: String
    $servesRevision: Int
    $store: String
    $credential: String
  ) {
    SpaceSetTenancy(
      enabled: $enabled
      addressing: $addressing
      required: $required
      servesEnvironment: $servesEnvironment
      servesRevision: $servesRevision
      store: $store
      credential: $credential
    ) {
      enabled
      addressing
      required
      servesEnvironment
      servesRevision
      store
      credential
      spaceHost
      accounts {
        enabled
        store
        credential
        mailCredential
      }
    }
  }
`;

export default SpaceSetTenancyMutation;
