const StyleUpdateSettingsMutation = /* GraphQL */ `
  mutation StyleUpdateSettingsMutation($environment: String!, $branch: String, $path: String!, $value: String!) {
    StyleUpdateSettings(environment: $environment, branch: $branch, path: $path, value: $value) {
      id
      variables
      platform
      mode
      cache
    }
  }
`;

export default StyleUpdateSettingsMutation;
