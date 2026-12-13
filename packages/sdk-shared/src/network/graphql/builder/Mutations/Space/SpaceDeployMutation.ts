import type { SpaceDeployment } from '../../../../../types';

export type TSpaceDeployMutation = SpaceDeployment;

const SpaceDeployMutation = /* GraphQL */ `
  mutation SpaceDeployMutation(
    $environment: String!
    $domain: String!
    $revision: Int
    $credentialIdentifier: String
    $deploy: Boolean
    $reason: String
  ) {
    SpaceDeploy(
      environment: $environment
      domain: $domain
      revision: $revision
      credentialIdentifier: $credentialIdentifier
      deploy: $deploy
      reason: $reason
    ) {
      id
      environment
      domain
      revision
      isVerified
      default
      mode
      provider
      deployId
      credential {
        identifier
      }
      createdAt
      updatedAt
    }
  }
`;

export default SpaceDeployMutation;
