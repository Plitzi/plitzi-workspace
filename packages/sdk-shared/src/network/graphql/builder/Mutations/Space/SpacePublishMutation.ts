export type TSpacePublishMutation = {
  revision: number;
  environment: string;
  description?: string;
  publishedAt: number;
};

const SpacePublishMutation = /* GraphQL */ `
  mutation SpacePublishMutation($environment: String!, $description: String!, $reason: String, $despiteTests: String) {
    SpacePublish(environment: $environment, description: $description, reason: $reason, despiteTests: $despiteTests) {
      environment
      description
      revision
      publishedAt
    }
  }
`;

export default SpacePublishMutation;
