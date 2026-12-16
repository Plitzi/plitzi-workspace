const SpaceRemovePluginMutation = /* GraphQL */ `
  mutation SpaceRemovePluginMutation($environment: String!, $branch: String, $pluginType: String!) {
    SpaceRemovePlugin(environment: $environment, branch: $branch, pluginType: $pluginType) {
      plugins {
        type
        resource
        settings
      }
    }
  }
`;

export default SpaceRemovePluginMutation;
