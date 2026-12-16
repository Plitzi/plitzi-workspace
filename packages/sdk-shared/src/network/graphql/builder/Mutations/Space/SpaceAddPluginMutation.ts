import type { PluginRaw } from '../../../../../types';

export type TSpaceAddPluginMutation = { plugins: PluginRaw[] };

const SpaceAddPluginMutation = /* GraphQL */ `
  mutation SpaceAddPluginMutation(
    $environment: String!
    $branch: String
    $pluginType: String!
    $resource: String!
    $override: Boolean
  ) {
    SpaceAddPlugin(
      environment: $environment
      branch: $branch
      pluginType: $pluginType
      resource: $resource
      override: $override
    ) {
      plugins {
        type
        resource
        settings
      }
    }
  }
`;

export default SpaceAddPluginMutation;
