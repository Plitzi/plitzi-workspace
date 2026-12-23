const StyleUpdateMutation = /* GraphQL */ `
  mutation StyleUpdateMutation($environment: String!, $branch: String, $entries: Json!, $step: String) {
    StyleUpdate(environment: $environment, branch: $branch, entries: $entries, step: $step) {
      id
      variables
      platform
      mode
      cache
    }
  }
`;

export default StyleUpdateMutation;
