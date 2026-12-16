const SpaceUpdateSettingsMutation = /* GraphQL */ `
  mutation SpaceUpdateSettingsMutation($environment: String!, $branch: String, $value: Json, $path: String) {
    SpaceUpdateSettings(environment: $environment, branch: $branch, value: $value, path: $path) {
      settings
    }
  }
`;

export default SpaceUpdateSettingsMutation;
